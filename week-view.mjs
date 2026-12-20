export function create(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function readDate(value, weekday = false) {
  const options = { day: 'numeric', month: 'short' };
  if (weekday) options.weekday = 'short';
  return new Intl.DateTimeFormat(undefined, options).format(new Date(`${value}T12:00:00`));
}

export function describeRisk({ task, status, scheduledDate }) {
  const due = readDate(task.due);
  const projected = scheduledDate ? ` · Planned ${readDate(scheduledDate)}` : '';
  if (status === 'overdue') return `Overdue since ${due}${projected}`;
  if (status === 'late') return `Due ${due}${projected}`;
  return `Due ${due} · No time found this week`;
}

export function renderForecast(forecast) {
  const riskPanel = document.getElementById('risk-panel');
  const riskList = document.getElementById('risks');
  const days = document.getElementById('forecast-days');
  const remaining = document.getElementById('forecast-remaining');
  riskList.replaceChildren();
  days.replaceChildren();
  remaining.textContent = '';
  riskPanel.hidden = !forecast?.risks.length;
  if (!forecast) return;

  for (const risk of forecast.risks) {
    const item = create('li');
    item.append(create('strong', risk.task.title), create('div', describeRisk(risk), 'meta'));
    riskList.append(item);
  }

  for (const session of forecast.sessions.slice(1)) {
    if (!session.scheduled.length) continue;
    const item = create('li', undefined, 'forecast-day');
    const order = create('ol');
    for (const task of session.scheduled) order.append(create('li', `${task.title} · ${task.minutes} min`));
    item.append(create('strong', readDate(session.date, true)), order);
    days.append(item);
  }
  if (!days.children.length) days.append(create('li', 'No work scheduled after today.', 'meta'));
  const unscheduled = forecast.outsideForecast.length;
  if (unscheduled) remaining.textContent = `${unscheduled} ${unscheduled === 1 ? 'task remains' : 'tasks remain'} outside the seven-day plan.`;
}
