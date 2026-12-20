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
      dates.set(prerequisite, [deadline, dates.get(prerequisite)].sort()[0]);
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
