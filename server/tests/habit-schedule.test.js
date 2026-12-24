import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getHabitConfigurationError,
  getHabitLogScheduleError,
} from '../src/modules/habits/services/habitService.js';

test('weekly habits stop accepting logs once their target is reached', () => {
  const habit = { frequency: 'x_times_week', target: 2 };
  const date = new Date('2026-12-24T00:00:00.000Z');

  assert.equal(getHabitLogScheduleError(habit, date, 1), null);
  assert.equal(
    getHabitLogScheduleError(habit, date, 2),
    "You've already reached this habit's weekly target."
  );
});

test('specific-day habits require a selected weekday and reject unscheduled dates', () => {
  const sunday = new Date('2026-12-27T00:00:00.000Z');
  assert.equal(
    getHabitLogScheduleError({ frequency: 'specific_days', specificDays: [0] }, sunday, 0),
    null
  );
  assert.equal(
    getHabitLogScheduleError({ frequency: 'specific_days', specificDays: [1] }, sunday, 0),
    'This habit is not scheduled for today.'
  );
  assert.equal(
    getHabitConfigurationError({ frequency: 'specific_days', specificDays: [] }),
    'Select at least one day for this habit.'
  );
});

test('habit schedules reject invalid weekly targets and duplicate weekdays', () => {
  assert.equal(
    getHabitConfigurationError({ frequency: 'x_times_week', target: 8 }),
    'Weekly target must be between 1 and 7.'
  );
  assert.equal(
    getHabitConfigurationError({ frequency: 'specific_days', specificDays: [1, 1] }),
    'Choose each weekday only once.'
  );
});
