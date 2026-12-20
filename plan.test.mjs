import assert from 'node:assert/strict';
import test from 'node:test';
import { planSession, validPrerequisite } from './plan.mjs';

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
