import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  finishWorkoutSessionSchema,
  startWorkoutSessionSchema,
  updateWorkoutSessionSchema,
} from '../src/modules/fitness/validations/fitness.validator.js';
import {
  Exercise,
  UserExercise,
  WorkoutLog,
  WorkoutSplit,
} from '../src/modules/fitness/models/exercise.model.js';
import { getExercises } from '../src/modules/fitness/services/fitnessService.js';
import {
  finishWorkoutSession,
  editCompletedWorkoutSession,
  deleteWorkoutSession,
  skipWorkoutSession,
  startWorkoutSession,
  updateWorkoutSession,
} from '../src/modules/fitness/services/workoutSessionService.js';

const sessionId = '4a3da254-1ac2-4c7e-a78f-0c30d2b37c29';

test('workout session validation accepts empty starts and rejects incomplete plan metadata', () => {
  assert.equal(startWorkoutSessionSchema.safeParse({
    sessionId,
    mode: 'empty',
  }).success, true);
  assert.equal(startWorkoutSessionSchema.safeParse({
    sessionId,
    mode: 'plan',
    splitId: '507f1f77bcf86cd799439011',
  }).success, false);
  assert.equal(startWorkoutSessionSchema.safeParse({
    sessionId,
    mode: 'repeat_last',
    sourceSessionId: sessionId,
  }).success, true);
  assert.equal(startWorkoutSessionSchema.safeParse({
    sessionId,
    mode: 'empty',
    sourceSessionId: sessionId,
  }).success, false);
  assert.equal(finishWorkoutSessionSchema.safeParse({ incompleteAction: 'remove' }).success, true);
  assert.equal(finishWorkoutSessionSchema.safeParse({ incompleteAction: 'anything' }).success, false);
});

test('workout session drafts allow blank sets but enforce safe set values and exercise references', () => {
  const validDraft = {
    revision: 0,
    exercises: [{
      exerciseId: '507f1f77bcf86cd799439011',
      sets: [{ completed: false, reps: '', weightKg: '' }],
    }],
  };
  assert.equal(updateWorkoutSessionSchema.safeParse(validDraft).success, true);
  assert.equal(updateWorkoutSessionSchema.safeParse({
    revision: 0,
    exercises: [{
      exerciseId: '507f1f77bcf86cd799439011',
      planExerciseIndex: 0,
      sets: [],
    }],
  }).success, true);
  assert.equal(updateWorkoutSessionSchema.safeParse({
    ...validDraft,
    exercises: [{
      exerciseId: '507f1f77bcf86cd799439011',
      customExerciseId: '507f1f77bcf86cd799439012',
      sets: [],
    }],
  }).success, false);
  assert.equal(updateWorkoutSessionSchema.safeParse({
    ...validDraft,
    exercises: [{
      exerciseId: '507f1f77bcf86cd799439011',
      sets: [{ completed: true, reps: 0 }],
    }],
  }).success, false);
});

test('workout sessions use one session-exercises schema path and preserve legacy logs', async () => {
  assert.ok(WorkoutLog.schema.path('sessionExercises'));
  const legacyWorkout = new WorkoutLog({ userId: new mongoose.Types.ObjectId(), exerciseName: 'Press' });
  await assert.doesNotReject(() => legacyWorkout.validate());
});

test('exercise list includes only the signed-in user custom exercises with customExerciseId', async () => {
  const originalExerciseFind = Exercise.find;
  const originalUserExerciseFind = UserExercise.find;
  const userId = new mongoose.Types.ObjectId();
  let customFilter;
  Exercise.find = async () => [{ _id: 'library-id', name: 'Press' }];
  UserExercise.find = (filter) => {
    customFilter = filter;
    return {
      sort: async () => [{
        _id: 'custom-id',
        name: 'My exercise',
        muscleGroup: 'legs',
        trackingType: 'duration',
        notes: 'Personal',
        userId: new mongoose.Types.ObjectId(),
      }],
    };
  };
  try {
    const exercises = await getExercises(userId);
    assert.deepEqual(customFilter, { userId });
    assert.deepEqual(exercises[0], { _id: 'library-id', name: 'Press' });
    assert.deepEqual(exercises[1], {
      _id: 'custom-id',
      customExerciseId: 'custom-id',
      name: 'My exercise',
      muscleGroup: 'legs',
      trackingType: 'duration',
      notes: 'Personal',
    });
  } finally {
    Exercise.find = originalExerciseFind;
    UserExercise.find = originalUserExerciseFind;
  }
});

test('empty and planned workout sessions save custom exercise references', async () => {
  const originals = {
    findOne: WorkoutLog.findOne,
    findOneAndUpdate: WorkoutLog.findOneAndUpdate,
    findById: Exercise.findById,
    findCustom: UserExercise.findOne,
  };
  const userId = new mongoose.Types.ObjectId();
  const customExerciseId = new mongoose.Types.ObjectId();
  const customExercise = {
    _id: customExerciseId,
    name: 'Custom stretch',
    trackingType: 'duration',
  };
  const planExercise = {
    planExerciseIndex: 0,
    customExerciseId,
    exerciseName: customExercise.name,
    trackingType: 'duration',
  };
  try {
    for (const mode of ['empty', 'plan']) {
      const session = {
        status: 'in_progress',
        revision: 0,
        planSnapshot: mode === 'plan' ? { exercises: [planExercise] } : undefined,
      };
      let savedExercises;
      WorkoutLog.findOne = async () => session;
      UserExercise.findOne = async (filter) => {
        assert.deepEqual(filter, { _id: customExerciseId, userId });
        return customExercise;
      };
      Exercise.findById = async () => null;
      WorkoutLog.findOneAndUpdate = async (_filter, update) => {
        savedExercises = update.$set.sessionExercises;
        return { ...session, sessionExercises: savedExercises };
      };

      const exercise = mode === 'plan'
        ? { planExerciseIndex: 0, sets: [] }
        : { customExerciseId, sets: [] };
      await updateWorkoutSession(userId, sessionId, {
        revision: 0,
        exercises: [exercise],
      });
      assert.equal(String(savedExercises[0].customExerciseId), String(customExerciseId));
      assert.equal(savedExercises[0].exerciseId, undefined);
      assert.equal(savedExercises[0].trackingType, 'duration');
    }
  } finally {
    WorkoutLog.findOne = originals.findOne;
    WorkoutLog.findOneAndUpdate = originals.findOneAndUpdate;
    Exercise.findById = originals.findById;
    UserExercise.findOne = originals.findCustom;
  }
});

test('empty workouts can start without an active workout plan', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  let created;
  WorkoutLog.findOne = async () => null;
  WorkoutLog.create = async (document) => {
    created = document;
    return document;
  };
  try {
    const session = await startWorkoutSession(userId, {
      sessionId,
      mode: 'empty',
      weightUnit: 'kg',
    });
    assert.equal(session.status, 'in_progress');
    assert.equal(session.mode, 'empty');
    assert.deepEqual(session.sessionExercises, []);
    assert.equal(created.userId, userId);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('a completed workout prevents starting another workout on the same local day', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  let created = false;
  WorkoutLog.findOne = async (filter) => {
    if (filter.status === 'completed') {
      return { status: 'completed', endedAt: new Date() };
    }
    return null;
  };
  WorkoutLog.create = async () => {
    created = true;
  };

  try {
    await assert.rejects(
      startWorkoutSession(userId, {
        sessionId: '5b3da254-1ac2-4c7e-a78f-0c30d2b37c29',
        mode: 'empty',
        weightUnit: 'kg',
        timeZone: 'UTC',
      }),
      (error) => error.statusCode === 409 && error.message.includes('completed today')
    );
    assert.equal(created, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('a workout completed on a previous local day does not block a new workout', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  WorkoutLog.findOne = async (filter) => {
    if (filter.status === 'completed') {
      return { status: 'completed', endedAt: yesterday };
    }
    return null;
  };
  WorkoutLog.create = async (document) => document;

  try {
    const session = await startWorkoutSession(userId, {
      sessionId: '6c3da254-1ac2-4c7e-a78f-0c30d2b37c29',
      mode: 'empty',
      weightUnit: 'kg',
      timeZone: 'UTC',
    });
    assert.equal(session.status, 'in_progress');
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('planned workouts require a split owned by the user and marked active', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalSplitFindOne = WorkoutSplit.findOne;
  const userId = new mongoose.Types.ObjectId();
  let splitFilter;
  let sessionCreated = false;
  WorkoutLog.findOne = async () => null;
  WorkoutSplit.findOne = async (filter) => {
    splitFilter = filter;
    return null;
  };
  const originalCreate = WorkoutLog.create;
  WorkoutLog.create = async () => {
    sessionCreated = true;
  };
  try {
    await assert.rejects(
      startWorkoutSession(userId, {
        sessionId,
        mode: 'plan',
        splitId: '507f1f77bcf86cd799439011',
        timeZone: 'UTC',
      }),
      (error) => error.statusCode === 404
    );
    assert.deepEqual(splitFilter, {
      _id: '507f1f77bcf86cd799439011',
      userId,
      isActive: true,
    });
    assert.equal(sessionCreated, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutSplit.findOne = originalSplitFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('stale workout revisions are rejected before attempting to save', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalFindOneAndUpdate = WorkoutLog.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  let updateAttempted = false;
  WorkoutLog.findOne = async () => ({
    status: 'in_progress',
    revision: 2,
    planSnapshot: { exercises: [] },
  });
  WorkoutLog.findOneAndUpdate = async () => {
    updateAttempted = true;
    return null;
  };
  try {
    await assert.rejects(
      updateWorkoutSession(userId, sessionId, { revision: 1, exercises: [] }),
      (error) => error.statusCode === 409
    );
    assert.equal(updateAttempted, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('finishing requires at least one valid completed set', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalFindOneAndUpdate = WorkoutLog.findOneAndUpdate;
  let updateAttempted = false;
  WorkoutLog.findOne = async () => ({
    status: 'in_progress',
    revision: 0,
    startedAt: new Date(),
    sessionExercises: [],
  });
  WorkoutLog.findOneAndUpdate = async () => {
    updateAttempted = true;
    return null;
  };
  try {
    await assert.rejects(
      finishWorkoutSession(new mongoose.Types.ObjectId(), sessionId, { incompleteAction: 'remove' }),
      (error) => error.statusCode === 400 && error.message.includes('at least one set')
    );
    assert.equal(updateAttempted, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('skipping an active workout preserves its saved exercises and does not complete it', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalFindOneAndUpdate = WorkoutLog.findOneAndUpdate;
  const exercises = [{ exerciseName: 'Press', trackingType: 'reps', sets: [{ reps: 8 }] }];
  let updateDocument;
  WorkoutLog.findOne = async () => ({
    status: 'in_progress',
    revision: 1,
    sessionExercises: exercises,
    startedAt: new Date(),
  });
  WorkoutLog.findOneAndUpdate = async (_filter, update) => {
    updateDocument = update;
    return { status: 'skipped', sessionExercises: exercises };
  };
  try {
    const skipped = await skipWorkoutSession(
      new mongoose.Types.ObjectId(),
      sessionId,
      { skipReason: 'busy' }
    );
    assert.equal(skipped.status, 'skipped');
    assert.deepEqual(skipped.sessionExercises, exercises);
    assert.equal(updateDocument.$set.status, 'skipped');
    assert.equal(updateDocument.$set.skipReason, 'busy');
    assert.equal(updateDocument.$set.xpAwardState, 'not_applicable');
    assert.equal(updateDocument.$set.xpAwarded, 0);
    assert.equal('sessionExercises' in updateDocument.$set, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('completed workouts can be edited without changing XP and refresh compatibility logs', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalFindOneAndUpdate = WorkoutLog.findOneAndUpdate;
  const originalUpdateOne = WorkoutLog.updateOne;
  const originalDeleteMany = WorkoutLog.deleteMany;
  const userId = new mongoose.Types.ObjectId();
  const session = {
    userId,
    sessionId,
    status: 'completed',
    revision: 3,
    startedAt: new Date('2026-12-17T10:00:00Z'),
    endedAt: new Date('2026-12-17T11:00:00Z'),
    weightUnit: 'kg',
    xpAwarded: 25,
    planSnapshot: {
      exercises: [{
        planExerciseIndex: 0,
        exerciseName: 'Press',
        trackingType: 'reps',
      }],
    },
  };
  let updateFilter;
  let updateDocument;
  let compatibilityUpdate;
  let cleanupFilter;
  WorkoutLog.findOne = async () => session;
  WorkoutLog.findOneAndUpdate = async (filter, update) => {
    updateFilter = filter;
    updateDocument = update;
    return {
      ...session,
      sessionExercises: [{
        planExerciseIndex: 0,
        exerciseName: 'Press',
        trackingType: 'reps',
        sets: [{ reps: 10, weightKg: 20, completed: true }],
      }],
      notes: 'Updated note',
      revision: 4,
    };
  };
  WorkoutLog.updateOne = async (_filter, update) => {
    compatibilityUpdate = update;
    return { acknowledged: true };
  };
  WorkoutLog.deleteMany = async (filter) => {
    cleanupFilter = filter;
    return { deletedCount: 0 };
  };
  try {
    const updated = await editCompletedWorkoutSession(userId, sessionId, {
      revision: 3,
      notes: 'Updated note',
      exercises: [{
        planExerciseIndex: 0,
        sets: [{ completed: true, reps: 10, weightKg: 20 }],
      }],
    });
    assert.equal(updated.status, 'completed');
    assert.equal(updated.xpAwarded, 25);
    assert.deepEqual(updateFilter, {
      userId,
      recordType: 'session',
      sessionId,
      status: 'completed',
      revision: 3,
    });
    assert.equal(updateDocument.$inc.revision, 1);
    assert.equal(compatibilityUpdate.$set.sets[0].reps, 10);
    assert.equal(cleanupFilter.sessionExerciseIndex.$gte, 1);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.findOneAndUpdate = originalFindOneAndUpdate;
    WorkoutLog.updateOne = originalUpdateOne;
    WorkoutLog.deleteMany = originalDeleteMany;
  }
});

test('completed workout edits reject unfinished sets before updating', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalFindOneAndUpdate = WorkoutLog.findOneAndUpdate;
  let updateAttempted = false;
  WorkoutLog.findOne = async () => ({
    status: 'completed',
    revision: 1,
    planSnapshot: {
      exercises: [{
        planExerciseIndex: 0,
        exerciseName: 'Press',
        trackingType: 'reps',
      }],
    },
  });
  WorkoutLog.findOneAndUpdate = async () => {
    updateAttempted = true;
    return null;
  };
  try {
    await assert.rejects(
      editCompletedWorkoutSession(new mongoose.Types.ObjectId(), sessionId, {
        revision: 1,
        exercises: [{
          planExerciseIndex: 0,
          sets: [{ completed: false, reps: 10 }],
        }],
      }),
      (error) => error.statusCode === 400 && error.message.includes('completed sets')
    );
    assert.equal(updateAttempted, false);
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('deleting a completed workout removes its owner-scoped compatibility rows', async () => {
  const originalFindOne = WorkoutLog.findOne;
  const originalDeleteMany = WorkoutLog.deleteMany;
  const originalFindOneAndDelete = WorkoutLog.findOneAndDelete;
  const userId = new mongoose.Types.ObjectId();
  const session = {
    userId,
    sessionId,
    status: 'completed',
    revision: 4,
    xpAwardState: 'complete',
  };
  let logFilter;
  let sessionFilter;
  WorkoutLog.findOne = async () => session;
  WorkoutLog.deleteMany = async (filter) => {
    logFilter = filter;
    return { deletedCount: 1 };
  };
  WorkoutLog.findOneAndDelete = async (filter) => {
    sessionFilter = filter;
    return session;
  };
  try {
    const deleted = await deleteWorkoutSession(userId, sessionId);
    assert.equal(deleted, session);
    assert.deepEqual(logFilter, {
      userId,
      sessionId,
      recordType: 'exercise',
      sessionExerciseIndex: { $exists: true },
    });
    assert.deepEqual(sessionFilter, {
      userId,
      recordType: 'session',
      sessionId,
      revision: 4,
    });
  } finally {
    WorkoutLog.findOne = originalFindOne;
    WorkoutLog.deleteMany = originalDeleteMany;
    WorkoutLog.findOneAndDelete = originalFindOneAndDelete;
  }
});
