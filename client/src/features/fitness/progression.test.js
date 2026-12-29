import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyProgressionSuggestion,
  collectExerciseHistory,
  getExerciseProgression,
  getImprovedExerciseNames,
  roundDisplayWeight,
} from './progression.js';

const exercise = {
  exerciseId: 'barbell-1',
  exerciseName: 'Bench Press',
  trackingType: 'reps',
  equipment: 'barbell',
};

const completedSession = (sessionId, endedAt, sessionExercises, status = 'completed') => ({
  sessionId,
  status,
  endedAt,
  weightUnit: 'kg',
  sessionExercises,
});

const exerciseRecord = (sets, id = 'barbell-1', trackingType = 'reps') => ({
  exerciseId: id,
  exerciseName: 'Bench Press',
  trackingType,
  sets,
});

const set = (reps, weightKg = 50, completed = true) => ({
  reps,
  weightKg,
  completed,
});

test('no completed history produces no suggestion', () => {
  const result = getExerciseProgression({ exercise, sessions: [], now: new Date() });
  assert.equal(result.lastPerformance, null);
  assert.equal(result.suggestion, null);
});

test('only completed sets in completed sessions are used; skipped and unfinished work is ignored', () => {
  const sessions = [
    completedSession('done', '2026-01-03T00:00:00Z', [
      exerciseRecord([set(12), set(4, 50, false)]),
    ]),
    completedSession('skipped', '2026-01-04T00:00:00Z', [
      exerciseRecord([set(15)]),
    ], 'skipped'),
    completedSession('unfinished', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(15)]),
    ], 'in_progress'),
  ];
  const result = getExerciseProgression({
    exercise,
    plannedSets: 2,
    sessions,
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.history.length, 1);
  assert.equal(result.lastPerformance.sets.length, 1);
  assert.equal(result.suggestion.action, 'increase_reps');
});

test('all planned sets at the top of the range increase weight and return to minimum reps', () => {
  const result = getExerciseProgression({
    exercise,
    plannedSets: 2,
    targetMinReps: 8,
    targetMaxReps: 12,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(12, 50), set(13, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'increase_weight');
  assert.deepEqual(result.suggestion.patches.map((patch) => patch.values.reps), [8, 8]);
  assert.deepEqual(result.suggestion.patches.map((patch) => patch.values.weightKg), [52.5, 52.5]);
});

test('pound increments are rounded in display units and converted back to kilograms', () => {
  const result = getExerciseProgression({
    exercise,
    weightUnit: 'lbs',
    plannedSets: 1,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(12, 100 / 2.20462)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'increase_weight');
  assert.equal(
    roundDisplayWeight(result.suggestion.patches[0].values.weightKg * 2.20462, 'lbs'),
    105
  );
  assert.equal(
    roundDisplayWeight(result.suggestion.patches[0].values.weightKg, 'kg'),
    47.6
  );
});

test('otherwise adds one rep to the weakest set without changing its load', () => {
  const result = getExerciseProgression({
    exercise,
    plannedSets: 2,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(10, 50), set(8, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.deepEqual(result.suggestion.patches, [{
    setIndex: 1,
    values: { reps: 9, weightKg: 50 },
  }]);
});

test('unplanned exercises use the default 8 to 12 rep range', () => {
  const result = getExerciseProgression({
    exercise,
    plannedSets: 1,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(11, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'increase_reps');
  assert.equal(result.suggestion.patches[0].values.reps, 12);
});

test('planned rep ranges override the default target', () => {
  const result = getExerciseProgression({
    exercise,
    plannedSets: 1,
    targetMinReps: 10,
    targetMaxReps: 15,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(14, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.patches[0].values.reps, 15);
});

test('two consecutive low-rep sessions reduce weight about ten percent', () => {
  const result = getExerciseProgression({
    exercise,
    targetMinReps: 8,
    sessions: [
      completedSession('latest', '2026-01-05T00:00:00Z', [exerciseRecord([set(6, 50)])]),
      completedSession('previous', '2026-01-03T00:00:00Z', [exerciseRecord([set(7, 50)])]),
      completedSession('skipped', '2026-01-04T00:00:00Z', [exerciseRecord([set(12, 60)])], 'skipped'),
    ],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'reduce');
  assert.equal(result.suggestion.patches[0].values.weightKg, 45);
});

test('21 days without a session never suggests an increase', () => {
  const result = getExerciseProgression({
    exercise,
    sessions: [completedSession('old', '2026-01-01T00:00:00Z', [
      exerciseRecord([set(12, 50)]),
    ])],
    now: new Date('2026-01-22T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'reduce');
  assert.equal(result.suggestion.patches[0].values.weightKg, 45);
});

test('pound deloads round in pounds while storing kilograms', () => {
  const result = getExerciseProgression({
    exercise,
    weightUnit: 'lbs',
    targetMinReps: 8,
    sessions: [
      completedSession('latest', '2026-01-05T00:00:00Z', [exerciseRecord([set(6, 100 / 2.20462)])]),
      completedSession('previous', '2026-01-03T00:00:00Z', [exerciseRecord([set(7, 100 / 2.20462)])]),
    ],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  const suggestedKg = result.suggestion.patches[0].values.weightKg;
  assert.equal(roundDisplayWeight(suggestedKg * 2.20462, 'lbs'), 90);
});

test('bodyweight progression adds an extra set after all planned sets reach the top', () => {
  const bodyweight = { ...exercise, equipment: 'bodyweight' };
  const result = getExerciseProgression({
    exercise: bodyweight,
    plannedSets: 2,
    targetMinReps: 8,
    targetMaxReps: 12,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(12, undefined), set(14, undefined)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'add_set');
  assert.deepEqual(result.suggestion.patches[0], { setIndex: 2, values: { reps: 8 } });
});

test('bodyweight progression adds reps before adding a set', () => {
  const result = getExerciseProgression({
    exercise: { ...exercise, equipment: 'bodyweight' },
    plannedSets: 1,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([{ reps: 10, completed: true }]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'increase_reps');
  assert.equal(result.suggestion.patches[0].values.reps, 11);
});

test('time and distance suggestions use the required increments', () => {
  const timeResult = getExerciseProgression({
    exercise: { ...exercise, trackingType: 'duration' },
    sessions: [completedSession('time', '2026-01-05T00:00:00Z', [
      exerciseRecord([{ durationSeconds: 30, completed: true }], 'barbell-1', 'duration'),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  const distanceResult = getExerciseProgression({
    exercise: { ...exercise, trackingType: 'distance' },
    sessions: [completedSession('distance', '2026-01-05T00:00:00Z', [
      exerciseRecord([{ distanceMeters: 1000, completed: true }], 'barbell-1', 'distance'),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(timeResult.suggestion.patches[0].values.durationSeconds, 35);
  assert.equal(distanceResult.suggestion.patches[0].values.distanceMeters, 1050);
});

test('equipment defaults use a 2 kg dumbbell step and 5 kg machine step', () => {
  const suggestionFor = (equipment) => getExerciseProgression({
    exercise: { ...exercise, equipment },
    plannedSets: 1,
    sessions: [completedSession(equipment, '2026-01-05T00:00:00Z', [
      exerciseRecord([set(12, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  }).suggestion.patches[0].values.weightKg;
  assert.equal(suggestionFor('dumbbell'), 52);
  assert.equal(suggestionFor('machine'), 55);
});

test('a custom per-exercise weight step overrides the equipment default', () => {
  const result = getExerciseProgression({
    exercise,
    weightStep: 1.25,
    plannedSets: 1,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(12, 50)]),
    ])],
    now: new Date('2026-01-06T00:00:00Z'),
  });
  assert.equal(result.suggestion.patches[0].values.weightKg, 51.3);
});

test('stale duration history repeats instead of increasing', () => {
  const result = getExerciseProgression({
    exercise: { ...exercise, trackingType: 'duration' },
    sessions: [completedSession('time', '2026-01-01T00:00:00Z', [
      exerciseRecord([{ durationSeconds: 30, completed: true }], 'barbell-1', 'duration'),
    ])],
    now: new Date('2026-01-22T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'repeat');
  assert.equal(result.suggestion.patches[0].values.durationSeconds, 30);
});

test('stale bodyweight history repeats the last performance without increasing', () => {
  const result = getExerciseProgression({
    exercise: { ...exercise, equipment: 'bodyweight' },
    sessions: [completedSession('old-bodyweight', '2026-01-01T00:00:00Z', [
      exerciseRecord([{ reps: 12, completed: true }]),
    ])],
    now: new Date('2026-01-22T00:00:00Z'),
  });
  assert.equal(result.suggestion.action, 'repeat');
  assert.equal(result.suggestion.patches[0].values.reps, 12);
});

test('old records match by name and convert stored pounds and duration minutes', () => {
  const history = collectExerciseHistory({
    exercise: { exerciseName: 'bench press', trackingType: 'reps' },
    legacyWorkouts: [{
      _id: 'legacy-id',
      recordType: 'exercise',
      exerciseName: 'Bench Press',
      trackingType: 'reps',
      weightUnit: 'lbs',
      workoutDate: '2026-01-05T00:00:00Z',
      sets: [{ reps: 10, weight: 110 }],
    }],
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].sets[0].weightKg, 110 / 2.20462);
});

test('legacy records without exercise IDs fall back to case-insensitive names', () => {
  const history = collectExerciseHistory({
    exercise,
    legacyWorkouts: [{
      recordType: 'exercise',
      exerciseName: 'bench press',
      workoutDate: '2026-01-05T00:00:00Z',
      sets: [{ reps: 9, weight: 45 }],
    }],
  });
  assert.equal(history.length, 1);
});

test('custom exercise history matches by customExerciseId', () => {
  const customExercise = {
    customExerciseId: 'custom-1',
    exerciseName: 'My Press',
    trackingType: 'reps',
  };
  const history = collectExerciseHistory({
    exercise: customExercise,
    sessions: [completedSession('custom-session', '2026-01-05T00:00:00Z', [{
      customExerciseId: 'custom-1',
      exerciseName: 'Renamed custom exercise',
      trackingType: 'reps',
      sets: [{ reps: 10, completed: true }],
    }])],
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].sets[0].reps, 10);
});

test('incomplete old workout records are excluded', () => {
  const history = collectExerciseHistory({
    exercise: { exerciseName: 'Bench Press' },
    legacyWorkouts: [{
      recordType: 'exercise',
      exerciseName: 'Bench Press',
      workoutDate: '2026-01-05T00:00:00Z',
      sets: [{ reps: 8, completed: false }, {}],
    }],
  });
  assert.equal(history.length, 0);
});

test('history matches exercise IDs instead of confusing same-named exercises', () => {
  const result = collectExerciseHistory({
    exercise,
    sessions: [completedSession('one', '2026-01-05T00:00:00Z', [
      exerciseRecord([set(10)], 'different-id'),
    ])],
    legacyWorkouts: [{
      recordType: 'exercise',
      exerciseId: 'different-id',
      exerciseName: 'Bench Press',
      workoutDate: '2026-01-04T00:00:00Z',
      sets: [{ reps: 8 }],
    }],
  });
  assert.equal(result.length, 0);
});

test('completed-session legacy mirrors are not double counted', () => {
  const session = completedSession('same', '2026-01-05T00:00:00Z', [
    exerciseRecord([set(10)]),
  ]);
  const history = collectExerciseHistory({
    exercise,
    sessions: [session],
    legacyWorkouts: [{
      _id: 'legacy',
      recordType: 'exercise',
      sessionId: 'same',
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      workoutDate: '2026-01-05T00:00:00Z',
      sets: [{ reps: 10, weight: 50 }],
    }],
  });
  assert.equal(history.length, 1);
});

test('finish improvement summary uses previous best performance', () => {
  const session = {
    sessionExercises: [{
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      trackingType: 'reps',
      sets: [set(13, 50)],
    }],
  };
  const names = getImprovedExerciseNames(session, () => [{
    bestSet: set(12, 50),
  }]);
  assert.deepEqual(names, ['Bench Press']);
});

test('using a suggestion fills only unfinished sets and never marks sets done', () => {
  const sets = [
    { reps: 12, weightKg: 50, completed: true },
    { reps: 10, weightKg: 50, completed: false },
  ];
  const suggested = applyProgressionSuggestion(sets, {
    patches: [
      { setIndex: 0, values: { reps: 8, weightKg: 52.5 } },
      { setIndex: 1, values: { reps: 8, weightKg: 52.5 } },
    ],
  });
  assert.deepEqual(suggested, [
    { reps: 12, weightKg: 50, completed: true },
    { reps: 8, weightKg: 52.5, completed: false },
  ]);
});

test('using a bodyweight suggestion appends an unfinished set with its plan target', () => {
  const suggested = applyProgressionSuggestion(
    [{ reps: 12, completed: false }],
    { addSet: true, patches: [{ setIndex: 1, values: { reps: 8 } }] },
    { completed: false, targetMinReps: 8, targetMaxReps: 12 }
  );
  assert.deepEqual(suggested[1], {
    completed: false,
    targetMinReps: 8,
    targetMaxReps: 12,
    reps: 8,
  });
});
