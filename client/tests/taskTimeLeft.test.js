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

test('task countdown formats short, long, and overdue durations', () => {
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
  }, now).label, '10 hr left');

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

test('task countdown tone follows the percentage of time remaining', () => {
  const createdAt = new Date(2027, 0, 1, 0, 0).toISOString();
  const task = {
    status: 'todo',
    createdAt,
    dueDate: '2027-01-11',
    dueTime: '00:00',
  };

  assert.equal(calculateTaskTimeLeft(task, new Date(2027, 0, 6, 0, 0)).tone, 'success');
  assert.equal(calculateTaskTimeLeft(task, new Date(2027, 0, 7, 0, 0)).tone, 'warning');
  assert.equal(calculateTaskTimeLeft(task, new Date(2027, 0, 8, 0, 0)).tone, 'danger');
});

test('task countdown uses a neutral tone when task creation time is missing', () => {
  assert.equal(calculateTaskTimeLeft({
    status: 'todo',
    dueDate: '2026-12-28',
    dueTime: '20:00',
  }, new Date(2026, 11, 28, 10, 0, 0)).tone, 'neutral');
});

test('task countdown handles no date and completed tasks', () => {
  assert.equal(calculateTaskTimeLeft({ status: 'todo' }).label, 'No due date');
  assert.equal(calculateTaskTimeLeft({ status: 'done', dueDate: '2026-12-28' }).label, 'Completed');
});
