import assert from 'node:assert/strict';
import test from 'node:test';
import { exportCalendar } from './calendar.mjs';

test('exports a transparent all-day event with the planned date and an escaped task name', () => {
  const file = exportCalendar([
    { date: '2026-12-21', scheduled: [{ id: 'one', title: 'Read, solve; review\nnotes', minutes: 25, due: '2026-12-22' }] },
    { date: '2026-12-22', scheduled: [] },
  ], new Date('2026-12-20T10:00:00Z'));
  assert.match(file, /DTSTAMP:20261220T100000Z\r\nDTSTART;VALUE=DATE:20261221\r\nTRANSP:TRANSPARENT/);
  assert.ok(file.includes('SUMMARY:Read\\, solve\\; review\\nnotes'));
  assert.match(file, /DESCRIPTION:Estimated study time: 25 minutes\. Due date: 2026-12-22\./);
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 1);
});

test('folds Unicode calendar lines at no more than 75 UTF-8 bytes', () => {
  const title = 'पढ़ाई 📚 '.repeat(12).trim();
  const file = exportCalendar([{ date: '2026-12-21', scheduled: [{ id: 'two', title, minutes: 15 }] }]);
  assert.ok(file.split('\r\n').every(line => Buffer.byteLength(line, 'utf8') <= 75));
  assert.ok(file.replaceAll('\r\n ', '').includes(`SUMMARY:${title}`));
});
