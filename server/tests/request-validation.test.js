import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoteSchema } from '../src/modules/notes/validations/note.validator.js';
import { createTaskSchema, updateTaskSchema } from '../src/modules/tasks/validations/task.validator.js';
import { createTransactionSchema } from '../src/modules/finance/validations/finance.validator.js';
import {
  activateWorkoutSplitSchema,
  skipWorkoutDaySchema,
  skipWorkoutExerciseSchema,
  workoutLogSchema,
  workoutSplitSchema,
} from '../src/modules/fitness/validations/fitness.validator.js';

test('note creation requires the model field body rather than content', () => {
  assert.equal(createNoteSchema.safeParse({ title: 'A note', body: 'Note text' }).success, true);
  assert.equal(createNoteSchema.safeParse({ title: 'A note', content: 'Note text' }).success, false);
});

test('task schemas reject malformed dates and invalid goal references', () => {
  assert.equal(createTaskSchema.safeParse({ title: 'Task', dueDate: '2025-02-30' }).success, false);
  assert.equal(updateTaskSchema.safeParse({ goalId: 'not-an-object-id' }).success, false);
  assert.equal(createTaskSchema.safeParse({ title: 'Task', goalId: '507f1f77bcf86cd799439011' }).success, true);
});

test('finance transaction validation rejects invalid types and non-positive amounts', () => {
  assert.equal(createTransactionSchema.safeParse({ type: 'expense', amount: 10 }).success, true);
  assert.equal(createTransactionSchema.safeParse({ type: 'transfer', amount: 10 }).success, false);
  assert.equal(createTransactionSchema.safeParse({ type: 'expense', amount: 0 }).success, false);
});

test('workout splits require seven unique days and valid exercise ranges', () => {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    .map((day) => ({
      day,
      title: 'Training',
      isRest: false,
      exercises: [{ name: 'Press', sets: 3, minReps: 8, maxReps: 12 }],
    }));

  assert.equal(workoutSplitSchema.safeParse({ name: 'My split', days }).success, true);
  assert.equal(workoutSplitSchema.safeParse({ name: ' ', days }).success, false);
  assert.equal(workoutSplitSchema.safeParse({
    name: 'My split',
    days: [{ ...days[0], exercises: [{ name: 'Press', sets: 1, minReps: 12, maxReps: 8 }] }, ...days.slice(1)],
  }).success, false);
  assert.equal(workoutSplitSchema.safeParse({
    name: 'My split',
    days: [{ ...days[0] }, ...days.slice(1, 6), days[0]],
  }).success, false);
});

test('workout split log metadata must be paired', () => {
  const workout = {
    sessionId: '4a3da254-1ac2-4c7e-a78f-0c30d2b37c29',
    exerciseName: 'Press',
    sets: [{ reps: 8, plannedMinReps: 8, plannedMaxReps: 12, weight: 60 }],
    splitId: '507f1f77bcf86cd799439011',
    splitDay: 'monday',
    splitDayTitle: 'Push',
    timeZone: 'Asia/Kolkata',
    weightUnit: 'lbs',
  };

  assert.equal(workoutLogSchema.safeParse(workout).success, true);
  assert.equal(workoutLogSchema.safeParse({ ...workout, sessionId: undefined }).success, true);
  assert.equal(workoutLogSchema.safeParse({ ...workout, sessionId: 'not-a-uuid' }).success, false);
  assert.equal(workoutLogSchema.safeParse({ ...workout, splitDayTitle: undefined }).success, false);
  assert.equal(workoutLogSchema.safeParse({ ...workout, splitExerciseIndex: 0 }).success, true);
  assert.equal(workoutLogSchema.safeParse({
    ...workout,
    splitId: undefined,
    splitDay: undefined,
    splitDayTitle: undefined,
    splitExerciseIndex: 0,
  }).success, false);
  assert.equal(workoutLogSchema.safeParse({
    ...workout,
    sets: [{ reps: 8, plannedMinReps: 12, plannedMaxReps: 8 }],
  }).success, false);
});

test('activating a workout plan requires a valid timezone', () => {
  assert.equal(activateWorkoutSplitSchema.safeParse({ timeZone: 'Asia/Kolkata' }).success, true);
  assert.equal(activateWorkoutSplitSchema.safeParse({ timeZone: 'not/a-timezone' }).success, false);
  assert.equal(activateWorkoutSplitSchema.safeParse({}).success, false);
});

test('skipping a workout day requires a real date, valid timezone, and split ID', () => {
  const skipRequest = {
    dateKey: '2026-12-16',
    timeZone: 'Asia/Kolkata',
    splitId: '507f1f77bcf86cd799439011',
  };

  assert.equal(skipWorkoutDaySchema.safeParse(skipRequest).success, true);
  assert.equal(skipWorkoutDaySchema.safeParse({ ...skipRequest, dateKey: '2026-02-30' }).success, false);
  assert.equal(skipWorkoutDaySchema.safeParse({ ...skipRequest, dateKey: '2026-99-99' }).success, false);
  assert.equal(skipWorkoutDaySchema.safeParse({ ...skipRequest, timeZone: 'not/a-timezone' }).success, false);
  assert.equal(skipWorkoutExerciseSchema.safeParse({
    ...skipRequest,
    exerciseIndex: 0,
    exerciseName: 'Press',
  }).success, true);
  assert.equal(skipWorkoutExerciseSchema.safeParse({
    ...skipRequest,
    exerciseIndex: -1,
    exerciseName: 'Press',
  }).success, false);
});
