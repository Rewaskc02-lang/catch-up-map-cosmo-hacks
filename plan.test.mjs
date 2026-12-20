import assert from 'node:assert/strict';
import test from 'node:test';
import { forecastWeek, localDateAfter, planSession, validPrerequisite } from './plan.mjs';

const notes = { id: 'notes', title: 'Read lecture notes', minutes: 20, due: '2026-12-23', after: '', done: false };
const lab = { id: 'lab', title: 'Submit database lab', minutes: 30, due: '2026-12-21', after: 'notes', done: false };
const quiz = { id: 'quiz', title: 'Networking quiz', minutes: 25, due: '2026-12-22', after: '', done: false };
const message = { id: 'message', title: 'Message partner', minutes: 10, due: '2026-12-22', after: '', done: false };

test('an urgent deadline advances its prerequisite and the plan fits the budget', () => {
  const plan = planSession([quiz, lab, notes, message], 60);
  assert.deepEqual(plan.scheduled.map(task => task.id), ['notes', 'lab', 'message']);
  assert.equal(plan.remaining, 0);
  assert.equal(plan.later[0].reason, 'Needs 25 min · 0 min left');
});

test('a task remains blocked when its prerequisite cannot fit', () => {
  const plan = planSession([notes, lab, message], 15);
  assert.deepEqual(plan.scheduled.map(task => task.id), ['message']);
  assert.equal(plan.later.find(entry => entry.task.id === 'lab').reason, 'Waiting on Read lecture notes');
});

test('completed prerequisites unlock work in later sessions', () => {
  const plan = planSession([{ ...notes, done: true }, lab], 30);
  assert.deepEqual(plan.scheduled.map(task => task.id), ['lab']);
  assert.equal(plan.later.length, 0);
});

test('prerequisite selection rejects self-reference, cycles and missing tasks', () => {
  assert.equal(validPrerequisite([notes, lab], 'notes', 'notes'), false);
  assert.equal(validPrerequisite([notes, lab], 'notes', 'lab'), false);
  assert.equal(validPrerequisite([notes, lab], 'notes', 'unknown'), false);
  assert.equal(validPrerequisite([notes, lab], 'lab', 'notes'), true);
});

test('empty tasks leave the whole session available', () => {
  assert.deepEqual(planSession([], 45), { scheduled: [], later: [], remaining: 45 });
});

test('the forecast carries prerequisites across days and flags the delayed assignment', () => {
  const sunday = new Date(2026, 11, 20, 12);
  const forecast = forecastWeek([notes, lab, quiz, message], 15, 35, sunday);
  assert.deepEqual(forecast.sessions.slice(0, 4).map(session => session.scheduled.map(task => task.id)),
    [['message'], ['notes'], ['lab'], ['quiz']]);
  assert.deepEqual(forecast.risks.map(({ task, status, scheduledDate }) => [task.id, status, scheduledDate]),
    [['lab', 'late', '2026-12-22'], ['quiz', 'late', '2026-12-23']]);
  assert.equal(notes.done, false);
  assert.deepEqual(forecast.outsideForecast, []);
});

test('a zero-minute budget accepts a day off and distinguishes overdue and unscheduled work', () => {
  const forecast = forecastWeek(
    [notes, lab, { ...quiz, due: '2026-12-19' }, { ...message, due: '2027-01-05' }],
    0, 0, new Date(2026, 11, 20, 12),
  );
  assert.equal(forecast.sessions[0].budget, 0);
  assert.equal(forecast.outsideForecast.length, 4);
  assert.deepEqual(forecast.risks.map(({ task, status }) => [task.id, status]),
    [['quiz', 'overdue'], ['lab', 'unscheduled'], ['notes', 'unscheduled']]);
});

test('a task scheduled on its due date is on time', () => {
  const forecast = forecastWeek([notes, lab], 20, 30, new Date(2026, 11, 20, 12));
  assert.equal(forecast.sessions[1].date, lab.due);
  assert.deepEqual(forecast.risks, []);
});

test('calendar day increments cross year boundaries without UTC conversion', () => {
  const newYearsEve = new Date(2026, 11, 31, 23, 30);
  assert.equal(localDateAfter(1, newYearsEve), '2027-01-01');
});

test('a day-specific override can reserve a day off without changing the default', () => {
  const forecast = forecastWeek([notes, lab], 20, 45, new Date(2026, 11, 20, 12), {
    '2026-12-20': 600,
    '2026-12-21': 0,
  });
  assert.deepEqual(forecast.sessions.slice(0, 3).map(({ budget, scheduled }) =>
    [budget, scheduled.map(task => task.id)]), [[20, ['notes']], [0, []], [45, ['lab']]]);
  assert.equal(forecast.risks[0].status, 'late');
});
