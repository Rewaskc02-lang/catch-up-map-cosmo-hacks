function calendarText(value) {
  return String(value).replaceAll('\\', '\\\\').replace(/\r\n?|\n/g, '\\n')
    .replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function foldLine(line) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let result = '';
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += size;
  }
  return result;
}

export function exportCalendar(sessions, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Catch-Up Map//Study Planner//EN', 'CALSCALE:GREGORIAN',
  ];
  for (const { date, scheduled } of sessions) {
    for (const task of scheduled) {
      const due = task.due ? ` Due date: ${task.due}.` : '';
      lines.push(
        'BEGIN:VEVENT', `UID:${calendarText(task.id)}@catch-up-map`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${date.replaceAll('-', '')}`, 'TRANSP:TRANSPARENT',
        `SUMMARY:${calendarText(task.title)}`,
        `DESCRIPTION:${calendarText(`Estimated study time: ${task.minutes} minutes.${due}`)}`,
        'END:VEVENT',
      );
    }
  }
  return [...lines, 'END:VCALENDAR', ''].map(foldLine).join('\r\n');
}
