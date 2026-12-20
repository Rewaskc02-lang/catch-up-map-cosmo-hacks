export function validPrerequisite(tasks, taskId, prerequisite) {
  const byId = new Map(tasks.map(task => [task.id, task]));
  const visited = new Set([taskId]);
  let next = prerequisite;
  while (next) {
    if (visited.has(next) || !byId.has(next)) return false;
    visited.add(next);
    next = byId.get(next).after;
  }
  return true;
}

export function planSession(tasks, budget) {
  const pending = tasks.filter(task => !task.done);
  const completed = new Set(tasks.filter(task => task.done).map(task => task.id));
  const byId = new Map(tasks.map(task => [task.id, task]));
  const dates = new Map(pending.map(task => [task.id, task.due || '9999-12-31']));

  for (const task of pending) {
    const deadline = dates.get(task.id);
    let prerequisite = task.after;
    const visited = new Set([task.id]);
    while (prerequisite && dates.has(prerequisite) && !visited.has(prerequisite)) {
      visited.add(prerequisite);
      if (deadline < dates.get(prerequisite)) dates.set(prerequisite, deadline);
      prerequisite = byId.get(prerequisite).after;
    }
  }

  const ranked = [...pending].sort((first, second) =>
    dates.get(first.id).localeCompare(dates.get(second.id))
  );
  const scheduled = [];
  const ready = new Set(completed);
  let remaining = budget;
  while (true) {
    const task = ranked.find(item =>
      !ready.has(item.id) && (!item.after || ready.has(item.after)) && item.minutes <= remaining
    );
    if (!task) break;
    scheduled.push(task);
    ready.add(task.id);
    remaining -= task.minutes;
  }

  const later = ranked.filter(task => !ready.has(task.id)).map(task => ({
    task,
    reason: task.after && !ready.has(task.after)
      ? `Waiting on ${byId.get(task.after)?.title ?? 'a missing prerequisite'}`
      : `Needs ${task.minutes} min · ${remaining} min left`
  }));
  return { scheduled, later, remaining };
}

export function localDateAfter(days = 0, from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

export function forecastWeek(tasks, todayMinutes, dailyMinutes, from = new Date(), overrides = {}) {
  const sessions = [];
  const scheduledDates = new Map();
  let pending = tasks;

  for (let day = 0; day < 7; day++) {
    const date = localDateAfter(day, from);
    const budget = day === 0 ? todayMinutes : (overrides[date] ?? dailyMinutes);
    const session = planSession(pending, budget);
    sessions.push({ date, budget, ...session });
    const toComplete = new Set(session.scheduled.map(task => task.id));
    for (const id of toComplete) scheduledDates.set(id, date);
    pending = pending.map(task => toComplete.has(task.id) ? { ...task, done: true } : task);
  }

  const risks = [];
  for (const task of tasks) {
    if (task.done || !task.due) continue;
    const scheduledDate = scheduledDates.get(task.id);
    if (task.due < sessions[0].date) {
      risks.push({ task, scheduledDate, status: 'overdue' });
    } else if (scheduledDate && scheduledDate > task.due) {
      risks.push({ task, scheduledDate, status: 'late' });
    } else if (!scheduledDate && task.due <= sessions.at(-1).date) {
      risks.push({ task, status: 'unscheduled' });
    }
  }
  risks.sort((first, second) => first.task.due.localeCompare(second.task.due));
  const outsideForecast = tasks.filter(task => !task.done && !scheduledDates.has(task.id));
  return { sessions, risks, outsideForecast };
}
