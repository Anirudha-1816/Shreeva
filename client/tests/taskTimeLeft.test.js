import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTaskTimeLeft,
  getTaskDeadline,
} from '../src/features/tasks/taskTimeLeft.js';

test('task deadlines use local calendar dates and 11:59 PM for date-only tasks', () => {
  const deadline = getTaskDeadline('2026-12-28T00:00:00.000Z');
  assert.equal(deadline.getFullYear(), 2026);
  assert.equal(deadline.getMonth(), 11);
  assert.equal(deadline.getDate(), 28);
  assert.equal(deadline.getHours(), 23);
  assert.equal(deadline.getMinutes(), 59);
});

test('task countdown uses 30-minute, 10-hour, 3-day and overdue states', () => {
  const now = new Date(2026, 11, 28, 10, 0, 0);

  assert.equal(calculateTaskTimeLeft({
    status: 'todo',
    dueDate: '2026-12-28',
    dueTime: '10:30',
    createdAt: '2026-12-27T10:00:00.000Z',
  }, now).label, '30 min left');

  assert.equal(calculateTaskTimeLeft({
    status: 'todo',
    dueDate: '2026-12-28',
    dueTime: '20:00',
  }, now).tone, 'warning');

  assert.equal(calculateTaskTimeLeft({
    status: 'todo',
    dueDate: '2026-12-31',
    dueTime: '10:00',
  }, now).label, '3 days left');

  assert.match(calculateTaskTimeLeft({
    status: 'todo',
    dueDate: '2026-12-28',
    dueTime: '09:00',
  }, now).label, /Overdue by 1 hr/);
});

test('task countdown handles no date and completed tasks', () => {
  assert.equal(calculateTaskTimeLeft({ status: 'todo' }).label, 'No due date');
  assert.equal(calculateTaskTimeLeft({ status: 'done', dueDate: '2026-12-28' }).label, 'Completed');
});
