import test from 'node:test';
import assert from 'node:assert/strict';
import { hasCompletedWorkoutToday } from './workoutDayStatus.js';

test('completed workouts count against the current day in the selected timezone', () => {
  assert.equal(hasCompletedWorkoutToday({
    sessions: [{
      status: 'completed',
      endedAt: '2026-06-02T07:15:00.000Z',
    }],
    timeZone: 'America/Los_Angeles',
    now: new Date('2026-06-03T06:30:00.000Z'),
  }), true);
});

test('unfinished and previous-day workouts do not block starting today', () => {
  assert.equal(hasCompletedWorkoutToday({
    sessions: [
      { status: 'in_progress', endedAt: '2026-06-02T10:00:00.000Z' },
      { status: 'completed', endedAt: '2026-06-01T10:00:00.000Z' },
    ],
    timeZone: 'UTC',
    now: new Date('2026-06-02T18:00:00.000Z'),
  }), false);
});

test('completed legacy workout logs also count for today', () => {
  assert.equal(hasCompletedWorkoutToday({
    legacyWorkouts: [{ workoutDate: '2026-06-02T10:00:00.000Z' }],
    timeZone: 'UTC',
    now: new Date('2026-06-02T18:00:00.000Z'),
  }), true);
});
