import { planSession, validPrerequisite } from './plan.mjs';

const el = id => document.getElementById(id);
const stateKey = 'catch-up-map-v1';
const form = el('task-form');
const budget = el('budget');
const title = el('task-name');
const error = el('task-error');
const prerequisite = el('task-prerequisite');
let editing = null;
let currentPlan;

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    if (saved && Array.isArray(saved.tasks) && Number.isInteger(saved.budget)) return saved;
  } catch {
    // A blocked or damaged store can still use the planner in memory.
  }
  return { tasks: [], budget: 60 };
}

const state = restore();
budget.value = state.budget;

function create(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function readDate(value) {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
    .format(new Date(`${value}T12:00:00`));
}

function renderTasks() {
  const byId = new Map(state.tasks.map(task => [task.id, task]));
  const previous = prerequisite.value;
  prerequisite.replaceChildren(new Option('No prerequisite', ''));
  for (const task of state.tasks) {
    if (validPrerequisite(state.tasks, editing, task.id)) {
      prerequisite.add(new Option(task.title, task.id));
    }
  }
  if ([...prerequisite.options].some(option => option.value === previous)) {
    prerequisite.value = previous;
  }
  const list = el('tasks');
  list.replaceChildren();
  if (!state.tasks.length) list.append(create('li', 'Add your first task or try the example.', 'meta'));
  for (const task of state.tasks) {
    const item = create('li', undefined, 'task-item');
    const done = create('input');
    done.type = 'checkbox';
    done.checked = task.done;
    done.setAttribute('aria-label', `Mark ${task.title} complete`);
    done.addEventListener('change', () => {
      task.done = done.checked;
      saveAndRender();
      document.getElementById(`done-${task.id}`)?.focus({ preventScroll: true });
    });
    done.id = `done-${task.id}`;
    const body = create('div', undefined, 'task-body');
    const detail = [`${task.minutes} min`];
    if (task.due) detail.push(`Due ${readDate(task.due)}`);
    if (task.after) detail.push(`After ${byId.get(task.after)?.title ?? 'a missing task'}`);
    body.append(create('strong', task.title, task.done ? 'done' : ''), create('div', detail.join(' · '), 'meta'));
    const edit = create('button', 'Edit', 'quiet');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Edit ${task.title}`);
    edit.addEventListener('click', () => startEdit(task));
    const remove = create('button', 'Remove', 'quiet');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Remove ${task.title}`);
    remove.addEventListener('click', () => removeTask(task));
    item.append(done, body, edit, remove);
    list.append(item);
  }
  el('sample').hidden = state.tasks.length > 0;
  const open = state.tasks.filter(task => !task.done).length;
  el('task-count').textContent = `${open} unfinished`;
}

function renderPlan() {
  const valid = budget.checkValidity() && budget.valueAsNumber >= 1;
  el('budget-error').hidden = valid;
  budget.setAttribute('aria-invalid', String(!valid));
  currentPlan = planSession(state.tasks, valid ? state.budget : 0);
  const { scheduled, later, remaining } = currentPlan;
  const used = valid ? state.budget - remaining : 0;
  el('summary').textContent = valid
    ? `${used} of ${state.budget} min planned · ${remaining} min free`
    : 'Set your available time to see a plan.';
  el('meter').max = state.budget;
  el('meter').value = used;
  const today = el('scheduled');
  const backlog = el('later');
  today.replaceChildren();
  backlog.replaceChildren();
  for (const [index, task] of scheduled.entries()) {
    const item = create('li');
    item.append(create('span', String(index + 1).padStart(2, '0'), 'step'), create('strong', task.title),
      create('div', `${task.minutes} min${task.due ? ` · Due ${readDate(task.due)}` : ''}`, 'meta'));
    today.append(item);
  }
  if (!scheduled.length) today.append(create('li', 'No tasks fit this session yet.', 'meta'));
  if (valid) {
    for (const { task, reason } of later) {
      const item = create('li');
      item.append(create('strong', task.title), create('div', reason, 'meta'));
      backlog.append(item);
    }
  }
  if (!later.length || !valid) backlog.append(create('li', 'Nothing to show.', 'meta'));
  el('copy').disabled = !valid || scheduled.length === 0;
  el('copy-status').textContent = '';
}

function saveAndRender() {
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch {
    document.querySelector('footer').textContent = 'Browser storage is unavailable. Copy your plan before closing this page.';
  }
  renderTasks();
  renderPlan();
}

function showError(message = '') {
  error.textContent = message;
  error.hidden = !message;
}

function startEdit(task) {
  editing = task.id;
  showError();
  renderTasks();
  title.value = task.title;
  el('task-minutes').value = task.minutes;
  el('task-due').value = task.due;
  prerequisite.value = task.after;
  el('save-task').textContent = 'Save task';
  el('cancel-edit').hidden = false;
  title.focus();
}

function resetEditor() {
  form.reset();
  editing = null;
  showError();
  el('save-task').textContent = 'Add task';
  el('cancel-edit').hidden = true;
}

function removeTask(task) {
  const dependent = state.tasks.find(item => item.after === task.id);
  if (dependent) {
    showError(`Change the prerequisite on “${dependent.title}” before removing this task.`);
    return;
  }
  state.tasks = state.tasks.filter(item => item.id !== task.id);
  if (editing === task.id) resetEditor();
  showError();
  saveAndRender();
  title.focus();
}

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
    showError('Enter a task name.');
    title.focus();
    return;
  }
  if (!validPrerequisite(state.tasks, id, task.after)) {
    showError('Choose a prerequisite that does not depend on this task.');
    prerequisite.focus();
    return;
  }
  if (editing) state.tasks = state.tasks.map(item => item.id === id ? task : item);
  else state.tasks.push(task);
  resetEditor();
  saveAndRender();
  title.focus();
});

el('cancel-edit').addEventListener('click', () => {
  resetEditor();
  renderTasks();
  title.focus();
});

budget.addEventListener('input', () => {
  if (budget.checkValidity()) {
    state.budget = budget.valueAsNumber;
    saveAndRender();
  } else {
    renderPlan();
  }
});

function dateAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

el('sample').addEventListener('click', () => {
  state.tasks = [
    { id: 'notes', title: 'Read database lecture notes', minutes: 20, due: dateAfter(3), after: '', done: false },
    { id: 'lab', title: 'Submit database lab', minutes: 30, due: dateAfter(1), after: 'notes', done: false },
    { id: 'quiz', title: 'Work through networking quiz', minutes: 25, due: dateAfter(2), after: '', done: false },
    { id: 'group', title: 'Message my lab partner', minutes: 10, due: dateAfter(2), after: '', done: false },
  ];
  saveAndRender();
  title.focus();
});

el('copy').addEventListener('click', async () => {
  const { scheduled, later, remaining } = currentPlan;
  const text = [
    `Catch-Up Map · ${state.budget - remaining}/${state.budget} min planned`,
    ...scheduled.map((task, index) => `${index + 1}. ${task.title} (${task.minutes} min)`),
    ...(later.length ? ['Later', ...later.map(({ task, reason }) => `- ${task.title} · ${reason}`)] : []),
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    el('copy-status').textContent = 'Copied.';
  } catch {
    const file = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = create('a');
    link.href = url;
    link.download = 'catch-up-plan.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    el('copy-status').textContent = 'Plan downloaded.';
  }
});

renderTasks();
renderPlan();
