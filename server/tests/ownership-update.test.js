import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Goal } from '../src/modules/goals/models/goal.model.js';
import { Task } from '../src/modules/tasks/models/task.model.js';
import { getTask, updateTask } from '../src/modules/tasks/services/taskService.js';
import { updateGoal } from '../src/modules/goals/services/goalService.js';
import {
  BodyMetric,
  WorkoutDayStatus,
  WorkoutLog,
  WorkoutSplit,
} from '../src/modules/fitness/models/exercise.model.js';
import {
  deleteWorkoutProgress,
  getWorkoutHistory,
  getPredefinedSplits,
  logWorkout,
  skipWorkoutDay,
  skipWorkoutExercise,
  setActiveWorkoutSplit,
  usePredefinedSplit,
  updateWorkoutSplit,
} from '../src/modules/fitness/services/fitnessService.js';

test('workout history excludes session parent records without changing the user scope', async () => {
  const originalFind = WorkoutLog.find;
  const userId = new mongoose.Types.ObjectId();
  let filter;
  WorkoutLog.find = (query) => {
    filter = query;
    return { sort: async () => [] };
  };
  try {
    await getWorkoutHistory(userId, 0);
    assert.deepEqual(filter, { userId, recordType: { $ne: 'session' } });
  } finally {
    WorkoutLog.find = originalFind;
  }
});

test('deleting fitness progress removes workouts, skips, and metrics for only the user', async () => {
  const originalStartSession = mongoose.startSession;
  const originalWorkoutDelete = WorkoutLog.deleteMany;
  const originalSkippedDayDelete = WorkoutDayStatus.deleteMany;
  const originalMetricDelete = BodyMetric.deleteMany;
  const originalMetricFind = BodyMetric.find;
  const userId = new mongoose.Types.ObjectId();
  const databaseSession = {
    withTransaction: async (operation) => operation(),
    endSession: async () => {},
  };
  const deletions = [];
  mongoose.startSession = async () => databaseSession;
  WorkoutLog.deleteMany = async (filter, options) => {
    deletions.push({ collection: 'workouts', filter, options });
    return { deletedCount: 2 };
  };
  WorkoutDayStatus.deleteMany = async (filter, options) => {
    deletions.push({ collection: 'skippedDays', filter, options });
    return { deletedCount: 1 };
  };
  BodyMetric.deleteMany = async (filter, options) => {
    deletions.push({ collection: 'bodyMetrics', filter, options });
    return { deletedCount: 3 };
  };
  BodyMetric.find = () => ({
    select: () => ({ select: async () => [] }),
  });

  try {
    const deleted = await deleteWorkoutProgress(userId);
    assert.deepEqual(deleted, {
      workoutsDeleted: 2,
      skippedDaysDeleted: 1,
      bodyMetricsDeleted: 3,
    });
    assert.deepEqual(
      deletions.map(({ collection, filter, options }) => ({
        collection,
        filter,
        usesTransaction: options.session === databaseSession,
      })),
      [
        { collection: 'workouts', filter: { userId }, usesTransaction: true },
        { collection: 'skippedDays', filter: { userId }, usesTransaction: true },
        { collection: 'bodyMetrics', filter: { userId }, usesTransaction: true },
      ]
    );
  } finally {
    mongoose.startSession = originalStartSession;
    WorkoutLog.deleteMany = originalWorkoutDelete;
    WorkoutDayStatus.deleteMany = originalSkippedDayDelete;
    BodyMetric.deleteMany = originalMetricDelete;
    BodyMetric.find = originalMetricFind;
  }
});

test('skipping a day requires an active split owned by the user', async () => {
  const originalFindOne = WorkoutSplit.findOne;
  const originalFindOneAndUpdate = WorkoutDayStatus.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId().toString();
  let filter;
  let statusWritten = false;
  WorkoutSplit.findOne = async (query) => {
    filter = query;
    return null;
  };
  WorkoutDayStatus.findOneAndUpdate = async () => {
    statusWritten = true;
  };
  try {
    await assert.rejects(
      skipWorkoutDay(userId, {
        dateKey: new Date().toISOString().slice(0, 10),
        timeZone: 'UTC',
        splitId,
      }),
      (error) => error.statusCode === 404 && error.message === 'Active workout split not found'
    );
    assert.deepEqual(filter, { _id: splitId, userId, isActive: true });
    assert.equal(statusWritten, false);
  } finally {
    WorkoutSplit.findOne = originalFindOne;
    WorkoutDayStatus.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('rest days cannot be recorded as skipped workouts', async () => {
  const originalFindOne = WorkoutSplit.findOne;
  const originalFindOneAndUpdate = WorkoutDayStatus.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId();
  const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getUTCDay()];
  let statusWritten = false;
  WorkoutSplit.findOne = async () => ({
    _id: splitId,
    name: 'My split',
    days: [{ day, title: 'Rest', isRest: true }],
  });
  WorkoutDayStatus.findOneAndUpdate = async () => {
    statusWritten = true;
  };
  try {
    await assert.rejects(
      skipWorkoutDay(userId, {
        dateKey: new Date().toISOString().slice(0, 10),
        timeZone: 'UTC',
        splitId: splitId.toString(),
      }),
      (error) => error.statusCode === 400 && error.message === 'A rest day cannot be skipped'
    );
    assert.equal(statusWritten, false);
  } finally {
    WorkoutSplit.findOne = originalFindOne;
    WorkoutDayStatus.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('exercise skips only persist exercises from the active split day', async () => {
  const originalSplitFindOne = WorkoutSplit.findOne;
  const originalStatusFindOne = WorkoutDayStatus.findOne;
  const originalStatusFindOneAndUpdate = WorkoutDayStatus.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId().toString();
  const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getUTCDay()];
  let update;
  WorkoutSplit.findOne = async (filter) => {
    assert.deepEqual(filter, { _id: splitId, userId, isActive: true });
    return {
      _id: splitId,
      name: 'My split',
      days: [{
        day,
        title: 'Training',
        isRest: false,
        exercises: [{ name: 'Press', sets: 3, minReps: 8, maxReps: 12 }],
      }],
    };
  };
  WorkoutDayStatus.findOne = async () => null;
  WorkoutDayStatus.findOneAndUpdate = async (_filter, updateDocument) => {
    update = updateDocument;
  };

  try {
    const request = {
      dateKey: new Date().toISOString().slice(0, 10),
      timeZone: 'UTC',
      splitId,
      exerciseIndex: 0,
    };
    await assert.rejects(
      skipWorkoutExercise(userId, { ...request, exerciseName: 'Not planned' }),
      (error) => error.statusCode === 400
        && error.message === 'Choose an exercise from the selected workout split day'
    );

    await skipWorkoutExercise(userId, { ...request, exerciseName: 'Press' });
    assert.deepEqual(update.$addToSet.skippedExercises, { exerciseIndex: 0, name: 'Press' });
    assert.equal(update.$set.status, 'partial');
  } finally {
    WorkoutSplit.findOne = originalSplitFindOne;
    WorkoutDayStatus.findOne = originalStatusFindOne;
    WorkoutDayStatus.findOneAndUpdate = originalStatusFindOneAndUpdate;
  }
});

test('active workout plans can be changed on any weekday', async () => {
  const originalDateTimeFormat = Intl.DateTimeFormat;
  const originalFindOne = WorkoutSplit.findOne;
  const originalUpdateMany = WorkoutSplit.updateMany;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId();
  let activePlansCleared = false;
  let splitSaved = false;
  WorkoutSplit.findOne = async () => ({
    _id: splitId,
    isActive: false,
    save: async () => { splitSaved = true; },
  });
  WorkoutSplit.updateMany = async () => { activePlansCleared = true; };
  Intl.DateTimeFormat = class {
    format() {
      return 'Wednesday';
    }
  };

  try {
    const split = await setActiveWorkoutSplit(userId, splitId);
    assert.equal(split.isActive, true);
    assert.equal(activePlansCleared, true);
    assert.equal(splitSaved, true);
  } finally {
    Intl.DateTimeFormat = originalDateTimeFormat;
    WorkoutSplit.findOne = originalFindOne;
    WorkoutSplit.updateMany = originalUpdateMany;
  }
});

test('predefined workout plans can be activated on any weekday', async () => {
  const originalDateTimeFormat = Intl.DateTimeFormat;
  const originalUpdateMany = WorkoutSplit.updateMany;
  const originalCreate = WorkoutSplit.create;
  const userId = new mongoose.Types.ObjectId();
  let activePlansCleared = false;
  let createdPlan;
  WorkoutSplit.updateMany = async () => { activePlansCleared = true; };
  WorkoutSplit.create = async (data) => {
    createdPlan = data;
    return data;
  };
  Intl.DateTimeFormat = class {
    format() {
      return 'Wednesday';
    }
  };

  try {
    const [predefined] = getPredefinedSplits();
    const split = await usePredefinedSplit(userId, predefined.id);
    assert.equal(activePlansCleared, true);
    assert.equal(split.userId, userId);
    assert.equal(split.isActive, true);
    assert.equal(createdPlan.name, predefined.name);
  } finally {
    Intl.DateTimeFormat = originalDateTimeFormat;
    WorkoutSplit.updateMany = originalUpdateMany;
    WorkoutSplit.create = originalCreate;
  }
});

test('task reads are owner-scoped and another users task is not found', async () => {
  const originalUpdateMany = Task.updateMany;
  const originalFindOne = Task.findOne;
  Task.updateMany = async () => ({ modifiedCount: 0 });
  Task.findOne = () => ({
    populate: () => ({
      lean: async () => null,
    }),
  });
  try {
    await assert.rejects(
      getTask(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()),
      (error) => error.statusCode === 404 && error.message === 'Task not found'
    );
  } finally {
    Task.updateMany = originalUpdateMany;
    Task.findOne = originalFindOne;
  }
});

test('task updates reject goals owned by another user', async () => {
  const originalExists = Goal.exists;
  Goal.exists = async () => false;
  try {
    await assert.rejects(
      updateTask(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), {
        goalId: new mongoose.Types.ObjectId().toString(),
      }),
      (error) => error.statusCode === 404 && error.message === 'Goal not found'
    );
  } finally {
    Goal.exists = originalExists;
  }
});

test('goal updates reject task references not owned by the user', async () => {
  const originalCountDocuments = Task.countDocuments;
  Task.countDocuments = async () => 0;
  try {
    await assert.rejects(
      updateGoal(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), {
        taskIds: [new mongoose.Types.ObjectId().toString()],
      }),
      (error) => error.statusCode === 404 && error.message === 'One or more tasks not found'
    );
  } finally {
    Task.countDocuments = originalCountDocuments;
  }
});

test('workout split updates reject splits owned by another user', async () => {
  const originalFindOneAndUpdate = WorkoutSplit.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId().toString();
  let filter;
  WorkoutSplit.findOneAndUpdate = async (query) => {
    filter = query;
    return null;
  };
  try {
    await assert.rejects(
      updateWorkoutSplit(userId, splitId, { name: 'Updated split', days: [] }),
      (error) => error.statusCode === 404 && error.message === 'Workout split not found'
    );
    assert.deepEqual(filter, { _id: splitId, userId });
  } finally {
    WorkoutSplit.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('workout logs reject split references not owned by the user', async () => {
  const originalFindOne = WorkoutSplit.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId().toString();
  let filter;
  let logCreated = false;
  WorkoutSplit.findOne = async (query) => {
    filter = query;
    return null;
  };
  WorkoutLog.create = async () => {
    logCreated = true;
    throw new Error('Workout log should not be created');
  };
  try {
    await assert.rejects(
      logWorkout(userId, {
        exerciseName: 'Press',
        sets: [{ reps: 8 }],
        splitId,
        splitDayTitle: 'Push',
      }),
      (error) => error.statusCode === 404 && error.message === 'Active workout plan not found'
    );
    assert.deepEqual(filter, { _id: splitId, userId, isActive: true });
    assert.equal(logCreated, false);
  } finally {
    WorkoutSplit.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('workouts cannot be logged manually without an active split', async () => {
  const originalFindOne = WorkoutSplit.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  let logCreated = false;
  WorkoutSplit.findOne = async () => null;
  WorkoutLog.create = async () => {
    logCreated = true;
  };
  try {
    await assert.rejects(
      logWorkout(userId, {
        exerciseName: 'Push-up',
        sets: [{ reps: 10 }],
      }),
      (error) => error.statusCode === 400
        && error.message === 'Choose an active training plan before logging a workout'
    );
    assert.equal(logCreated, false);
  } finally {
    WorkoutSplit.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});

test('workout split logs reject exercises that are not in the selected day', async () => {
  const originalFindOne = WorkoutSplit.findOne;
  const originalCreate = WorkoutLog.create;
  const userId = new mongoose.Types.ObjectId();
  const splitId = new mongoose.Types.ObjectId().toString();
  const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()];
  let filter;
  let logCreated = false;
  WorkoutSplit.findOne = async (query) => {
    filter = query;
    return { isActive: true, days: [{ day, title: 'Push', isRest: false, exercises: [] }] };
  };
  WorkoutLog.create = async () => {
    logCreated = true;
  };
  try {
    await assert.rejects(
      logWorkout(userId, {
        exerciseName: 'Custom exercise',
        sets: [{ reps: 8 }],
        splitId,
        splitDay: day,
        splitDayTitle: 'Push',
      }),
      (error) => error.statusCode === 400
        && error.message === 'Choose an exercise from the selected workout split day'
    );
    assert.deepEqual(filter, { _id: splitId, userId, isActive: true });
    assert.equal(logCreated, false);
  } finally {
    WorkoutSplit.findOne = originalFindOne;
    WorkoutLog.create = originalCreate;
  }
});
