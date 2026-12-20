import { forecastWeek, localDateAfter, validPrerequisite } from './plan.mjs?v=3';
import { exportCalendar } from './calendar.mjs';
import { create, describeRisk, el, formatDate, renderDays, renderRisks } from './week-view.mjs?v=3';

const stateKey = 'catch-up-map-v1';
const dialog = el('task-dialog');
const form = el('task-form');
const taskName = el('task-name');
const dailyBudget = el('daily-budget');
const sessionBudget = el('session-budget');
const longDate = { weekday: 'long', day: 'numeric', month: 'long' };

let selectedIndex = 0;
let editing = null;
let editorTrigger = null;
let plan;

function restore() {
  const defaults = { tasks: [], budget: 60, dailyBudget: 45, overrides: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    if (saved && Array.isArray(saved.tasks)) return { ...defaults, ...saved };
  } catch {
    // A blocked or damaged store can still use the planner in memory.
  }
  return defaults;
}

const state = restore();
dailyBudget.value = state.dailyBudget;
sessionBudget.value = state.budget;

function save() {
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch {
    el('storage-status').textContent = 'Storage is unavailable. Copy the plan before closing this page.';
  }
}

function completeControl(task, scope) {
  const check = create('input', undefined, 'complete-control');
  check.type = 'checkbox';
  check.id = `${scope}-${task.id}`;
  check.checked = task.done;
  check.setAttribute('aria-label', task.done ? `Reopen ${task.title}` : `Complete ${task.title}`);
  check.addEventListener('change', () => {
    task.done = check.checked;
    save();
    renderTasks();
    renderPlan();
    const control = el(check.id) ?? el('add-task');
    if (!control.closest('details:not([open])')) control.focus({ preventScroll: true });
    else el('completed-label').focus({ preventScroll: true });
  });
  return check;
}

function renderTasks() {
  const pending = el('tasks');
  const doneList = el('done-tasks');
  pending.replaceChildren();
  doneList.replaceChildren();
  const byId = new Map(state.tasks.map(task => [task.id, task]));
  for (const task of state.tasks) {
    const item = create('li');
    const content = create('div', undefined, 'task-main');
    const edit = create('button', task.title, `task-title-button${task.done ? ' completed' : ''}`);
    edit.id = `edit-${task.id}`;
    edit.type = 'button';
    edit.setAttribute('aria-label', `Edit ${task.title}`);
    edit.addEventListener('click', () => openEditor(task));
    const details = [`${task.minutes} min`];
    if (task.due) details.push(`Due ${formatDate(task.due)}`);
    if (task.after && byId.has(task.after)) details.push(`After ${byId.get(task.after).title}`);
    content.append(edit, create('p', details.join(' · '), 'meta'));
    item.append(completeControl(task, 'task'), content);
    (task.done ? doneList : pending).append(item);
  }
  if (!pending.children.length) pending.append(create('li', 'No open tasks.', 'list-empty'));
  el('task-count').textContent = `${state.tasks.length - doneList.children.length} open`;
  el('completed').hidden = !doneList.children.length;
  el('completed-label').textContent = `Completed (${doneList.children.length})`;
}

function renderAgenda(session) {
  const today = selectedIndex === 0;
  el('agenda-title').textContent = today ? 'Today' : formatDate(session.date, { weekday: 'long' });
  el('session-date').textContent = formatDate(session.date, { day: 'numeric', month: 'long' });
  el('reset-day').hidden = today || !Object.hasOwn(state.overrides, session.date);
  const scheduled = el('scheduled');
  scheduled.replaceChildren(...session.scheduled.map(task => {
    const item = create('li');
    const content = create('div', undefined, 'task-main');
    content.append(create('strong', task.title));
    if (task.due) content.append(create('p', `Due ${formatDate(task.due)}`, 'meta task-detail'));
    item.append(completeControl(task, 'agenda'), content, create('span', `${task.minutes} min`, 'duration'));
    return item;
  }));

  const noTasks = state.tasks.length === 0;
  el('agenda-empty').hidden = !!session.scheduled.length;
  el('sample').hidden = !noTasks;
  el('empty-title').textContent = noTasks ? 'Your plan starts here' : 'Nothing scheduled';
  el('empty-copy').textContent = noTasks
    ? 'Add a task with a time estimate, or load an example.'
    : session.later.length ? 'Try more time on this day or check the tasks below.' : 'No unfinished work is planned for this day.';

  const deferred = el('deferred');
  deferred.hidden = !today || !session.later.length;
  el('deferred-label').textContent = `Deferred today (${session.later.length})`;
  el('later').replaceChildren(...(today ? session.later.map(({ task, reason }) => {
    const item = create('li');
    item.append(create('strong', task.title), create('p', reason, 'meta'));
    return item;
  }) : []));
}

function renderPlan(syncBudget = false) {
  const date = new Date();
  plan = forecastWeek(state.tasks, state.budget, state.dailyBudget, date, state.overrides);
  const session = plan.sessions[selectedIndex];
  if (syncBudget) sessionBudget.value = session.budget;
  const first = formatDate(plan.sessions[0].date);
  const last = formatDate(plan.sessions.at(-1).date);
  el('week-range').textContent = `${first} – ${last}`;
  renderDays(plan.sessions, selectedIndex, index => {
    selectedIndex = index;
    el('session-error').hidden = true;
    sessionBudget.removeAttribute('aria-invalid');
    renderPlan(true);
  });
  renderAgenda(session);
  renderRisks(plan.risks);
  const planned = session.budget - session.remaining;
  el('summary').textContent = `${planned} min planned · ${session.remaining} min open`;
  el('meter').max = Math.max(1, session.budget);
  el('meter').value = planned;
  const canExport = plan.sessions.some(day => day.scheduled.length);
  el('copy').disabled = !canExport;
  el('calendar').disabled = !canExport;
  el('export-status').textContent = '';
}

function setError(id, message = '') {
  const error = el(id);
  error.textContent = message;
  error.hidden = !message;
}

function openEditor(task = null) {
  editorTrigger = document.activeElement?.id;
  editing = task?.id ?? null;
  form.reset();
  setError('task-error');
  const after = el('task-prerequisite');
  after.replaceChildren(new Option('No prerequisite', ''));
  for (const candidate of state.tasks) {
    if (validPrerequisite(state.tasks, editing, candidate.id)) {
      after.add(new Option(candidate.title, candidate.id));
    }
  }
  if (task) {
    taskName.value = task.title;
    el('task-minutes').value = task.minutes;
    el('task-due').value = task.due;
    after.value = task.after;
  }
  el('editor-title').textContent = task ? 'Edit task' : 'Add task';
  el('save-task').textContent = task ? 'Save changes' : 'Add task';
  el('remove-task').hidden = !task;
  dialog.showModal();
  taskName.focus();
}

dialog.addEventListener('close', () => {
  const trigger = el(editorTrigger) ?? el('add-task');
  if (!trigger.closest('details:not([open])')) trigger.focus({ preventScroll: true });
  else el('add-task').focus({ preventScroll: true });
});

el('add-task').addEventListener('click', () => openEditor());
el('close-editor').addEventListener('click', () => dialog.close());

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const id = editing ?? crypto.randomUUID();
  const task = {
    id, title: data.get('title').trim(), minutes: Number(data.get('minutes')),
    due: data.get('due'), after: data.get('after'),
    done: state.tasks.find(item => item.id === id)?.done ?? false,
  };
  if (!task.title) {
    setError('task-error', 'Enter a task name.');
    taskName.focus();
    return;
  }
  if (!validPrerequisite(state.tasks, id, task.after)) {
    setError('task-error', 'Choose a prerequisite that does not depend on this task.');
    return;
  }
  if (editing) state.tasks = state.tasks.map(item => item.id === id ? task : item);
  else state.tasks.push(task);
  save();
  renderTasks();
  renderPlan();
  dialog.close();
});

el('remove-task').addEventListener('click', () => {
  const dependent = state.tasks.find(task => task.after === editing);
  if (dependent) {
    setError('task-error', `Change the prerequisite on “${dependent.title}” before deleting this task.`);
    return;
  }
  state.tasks = state.tasks.filter(task => task.id !== editing);
  save();
  renderTasks();
  renderPlan();
  dialog.close();
});

function budgetInput(input, errorId, change) {
  input.addEventListener('input', () => {
    const valid = input.validity.valid;
    el(errorId).hidden = valid;
    input.setAttribute('aria-invalid', String(!valid));
    if (!valid) return;
    change(input.valueAsNumber);
    save();
    renderPlan();
  });
}

budgetInput(sessionBudget, 'session-error', value => {
  if (selectedIndex === 0) state.budget = value;
  else state.overrides[plan.sessions[selectedIndex].date] = value;
});
budgetInput(dailyBudget, 'daily-error', value => {
  state.dailyBudget = value;
  if (selectedIndex && !Object.hasOwn(state.overrides, plan.sessions[selectedIndex].date)) sessionBudget.value = value;
});

el('reset-day').addEventListener('click', () => {
  delete state.overrides[plan.sessions[selectedIndex].date];
  save();
  renderPlan(true);
  sessionBudget.focus();
});

el('sample').addEventListener('click', () => {
  const notes = crypto.randomUUID();
  state.tasks = [
    { id: notes, title: 'Read database lecture notes', minutes: 20, due: localDateAfter(3), after: '', done: false },
    { id: crypto.randomUUID(), title: 'Submit database lab', minutes: 30, due: localDateAfter(1), after: notes, done: false },
    { id: crypto.randomUUID(), title: 'Work through networking quiz', minutes: 25, due: localDateAfter(2), after: '', done: false },
    { id: crypto.randomUUID(), title: 'Message my lab partner', minutes: 10, due: localDateAfter(2), after: '', done: false },
  ];
  save();
  renderTasks();
  renderPlan();
  el('add-task').focus({ preventScroll: true });
});

function download(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = create('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

el('copy').addEventListener('click', async () => {
  const lines = ['Catch-Up Map'];
  for (const session of plan.sessions) {
    if (!session.scheduled.length) continue;
    lines.push(formatDate(session.date, longDate));
    lines.push(...session.scheduled.map(task => `- ${task.title} (${task.minutes} min)`));
  }
  if (plan.risks.length) {
    lines.push('Deadlines at risk', ...plan.risks.map(risk => `- ${risk.task.title} · ${describeRisk(risk)}`));
  }
  if (plan.outsideForecast.length) {
    lines.push('Unscheduled', ...plan.outsideForecast.map(task => `- ${task.title} (${task.minutes} min)`));
  }
  const text = lines.join('\n');
  try {
    await navigator.clipboard.writeText(text);
    el('export-status').textContent = 'Week copied.';
  } catch {
    download(text, 'catch-up-plan.txt', 'text/plain;charset=utf-8');
    el('export-status').textContent = 'Week downloaded.';
  }
});

el('calendar').addEventListener('click', () => {
  download(exportCalendar(plan.sessions), 'catch-up-week.ics', 'text/calendar;charset=utf-8');
  el('export-status').textContent = 'Calendar downloaded.';
});

renderTasks();
renderPlan();
