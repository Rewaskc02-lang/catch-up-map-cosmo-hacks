export const el = id => document.getElementById(id);

export function create(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function formatDate(value, options = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(`${value}T12:00:00`));
}

export function describeRisk({ task, status, scheduledDate }) {
  const due = formatDate(task.due);
  const projected = scheduledDate ? ` · Planned ${formatDate(scheduledDate)}` : '';
  if (status === 'overdue') return `Overdue since ${due}${projected}`;
  if (status === 'late') return `Due ${due}${projected}`;
  return `Due ${due} · Outside this week’s plan`;
}

export function renderDays(sessions, selectedIndex, onSelect) {
  const navigation = el('days');
  const focusedDate = navigation.contains(document.activeElement) ? document.activeElement.dataset.date : '';
  navigation.replaceChildren();
  for (const [index, session] of sessions.entries()) {
    const planned = session.budget - session.remaining;
    const button = create('button');
    button.type = 'button';
    button.dataset.date = session.date;
    button.setAttribute('aria-pressed', String(index === selectedIndex));
    const dateLabel = formatDate(session.date, { weekday: 'long', day: 'numeric', month: 'long' });
    button.setAttribute('aria-label', `${index === 0 ? 'Today, ' : ''}${dateLabel}, ${planned} of ${session.budget} minutes planned`);
    const day = index === 0 ? 'Today' : formatDate(session.date, { weekday: 'short' });
    button.append(
      create('span', day, 'day-label'),
      create('strong', String(Number(session.date.slice(-2))), 'day-number'),
      create('span', `${planned} min`, 'day-meta'),
    );
    button.addEventListener('click', () => onSelect(index));
    navigation.append(button);
    if (focusedDate === session.date) button.focus({ preventScroll: true });
  }
}

export function renderRisks(risks) {
  el('risk-panel').hidden = !risks.length;
  el('risk-count').textContent = String(risks.length);
  el('risks').replaceChildren(...risks.map(risk => {
    const item = create('li');
    item.append(create('strong', risk.task.title), create('div', describeRisk(risk), 'meta'));
    return item;
  }));
}
