import {
  Exercise,
  UserExercise,
  WorkoutDayStatus,
  WorkoutLog,
  WorkoutSplit,
} from '../models/exercise.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import {
  checkPersonalRecord,
  getDateKeyInTimeZone,
  getWeekdayInTimeZone,
} from './fitnessService.js';

const SESSION_RECORD = { recordType: 'session' };
const ACTIVE_SESSION = { ...SESSION_RECORD, status: 'in_progress' };
const XP_LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const LBS_PER_KG = 2.20462;

const plainObject = (value) => (
  typeof value?.toObject === 'function' ? value.toObject() : value
);

const resolveTrackingType = (exercise) => (
  exercise?.trackingType || (exercise?.muscleGroup === 'cardio' ? 'distance' : 'reps')
);

const findSession = (userId, sessionId) => (
  WorkoutLog.findOne({ userId, ...SESSION_RECORD, sessionId })
);

const makeSessionExercise = async (userId, planExercise, planExerciseIndex) => {
  const defaultExercise = await Exercise.findOne({ name: planExercise.name });
  const customExercise = defaultExercise
    ? null
    : await UserExercise.findOne({ userId, name: planExercise.name });
  const exercise = defaultExercise || customExercise;
  const trackingType = resolveTrackingType(exercise);

  return {
    ...(defaultExercise ? { exerciseId: defaultExercise._id } : {}),
    ...(customExercise ? { customExerciseId: customExercise._id } : {}),
    planExerciseIndex,
    exerciseName: planExercise.name,
    trackingType,
    notes: planExercise.description || '',
    sets: Array.from({ length: planExercise.sets }, () => ({
      completed: false,
      targetMinReps: planExercise.minReps,
      targetMaxReps: planExercise.maxReps,
    })),
  };
};

const makePlanSnapshot = async (userId, split, day, splitDay) => {
  const exercises = [];
  for (const [planExerciseIndex, exercise] of splitDay.exercises.entries()) {
    exercises.push(await makeSessionExercise(userId, exercise, planExerciseIndex));
  }
  return {
    name: split.name,
    day,
    dayTitle: splitDay.title || '',
    exercises,
  };
};

const copySessionExercise = (exercise, index, useSnapshotIndex = false) => {
  const source = plainObject(exercise);
  const planExerciseIndex = source.planExerciseIndex
    ?? (useSnapshotIndex ? index : undefined);
  return {
    ...(source.exerciseId ? { exerciseId: source.exerciseId } : {}),
    ...(source.customExerciseId ? { customExerciseId: source.customExerciseId } : {}),
    ...(planExerciseIndex !== undefined ? { planExerciseIndex } : {}),
    exerciseName: source.exerciseName,
    trackingType: source.trackingType || 'reps',
    notes: source.notes || '',
    sets: (source.sets || []).map((set) => ({
      ...(plainObject(set)),
      completed: false,
      _id: undefined,
    })),
  };
};

const legacyWorkoutSet = (set, weightUnit) => {
  const source = plainObject(set);
  const weight = source.weight === undefined
    ? undefined
    : weightUnit === 'lbs' ? source.weight / LBS_PER_KG : source.weight;
  return {
    ...(source.reps !== undefined ? { reps: source.reps } : {}),
    ...(weight !== undefined ? { weightKg: weight } : {}),
    ...(source.durationSeconds !== undefined
      ? { durationSeconds: source.durationSeconds }
      : source.duration !== undefined ? { durationSeconds: Math.round(source.duration * 60) } : {}),
    ...(source.distanceMeters !== undefined ? { distanceMeters: source.distanceMeters } : {}),
    ...(source.plannedMinReps !== undefined ? { targetMinReps: source.plannedMinReps } : {}),
    ...(source.plannedMaxReps !== undefined ? { targetMaxReps: source.plannedMaxReps } : {}),
    ...(source.notes ? { notes: source.notes } : {}),
    completed: false,
  };
};

const makeRepeatSnapshotFromLegacy = async (userId, latestWorkout) => {
  const query = WorkoutLog.find({
    userId,
    recordType: { $ne: 'session' },
    ...(latestWorkout.sessionId ? { sessionId: latestWorkout.sessionId } : { _id: latestWorkout._id }),
  });
  const workouts = await query.sort({ workoutDate: 1, _id: 1 });
  const exercises = [];
  for (const workout of workouts) {
    let exercise = workout.exerciseId
      ? await Exercise.findById(workout.exerciseId)
      : await Exercise.findOne({ name: workout.exerciseName });
    let customExercise = workout.customExerciseId
      ? await UserExercise.findOne({ _id: workout.customExerciseId, userId })
      : null;
    if (!exercise && !customExercise && !workout.exerciseId && !workout.customExerciseId) {
      customExercise = await UserExercise.findOne({ userId, name: workout.exerciseName });
    }

    const planExerciseIndex = exercises.length;
    exercises.push({
      ...(exercise ? { exerciseId: exercise._id } : {}),
      ...(customExercise ? { customExerciseId: customExercise._id } : {}),
      planExerciseIndex,
      exerciseName: workout.exerciseName,
      trackingType: workout.trackingType || resolveTrackingType(exercise || customExercise),
      notes: workout.notes || '',
      sets: (workout.sets || []).map((set) => legacyWorkoutSet(set, workout.weightUnit)),
    });
  }

  if (!exercises.length) {
    throw new ApiError(400, 'There is no previous workout to repeat. Start an empty workout instead.');
  }

  return {
    planNameSnapshot: latestWorkout.planNameSnapshot || 'Previous workout',
    splitId: latestWorkout.splitId,
    splitDay: latestWorkout.splitDay,
    planSnapshot: {
      name: latestWorkout.planNameSnapshot || 'Previous workout',
      day: latestWorkout.splitDay || 'monday',
      dayTitle: latestWorkout.splitDayTitle || '',
      exercises: exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({
          completed: false,
          ...(set.targetMinReps !== undefined ? { targetMinReps: set.targetMinReps } : {}),
          ...(set.targetMaxReps !== undefined ? { targetMaxReps: set.targetMaxReps } : {}),
        })),
      })),
    },
    sessionExercises: exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set, completed: false })),
    })),
  };
};

const makeRepeatSnapshot = async (userId, sourceSessionId) => {
  let previousSession;
  if (sourceSessionId) {
    previousSession = await findSession(userId, sourceSessionId);
    if (previousSession && previousSession.status !== 'completed') {
      throw new ApiError(400, 'Only a completed workout can be repeated');
    }
  } else {
    const previousSessionQuery = WorkoutLog.findOne({
      userId,
      ...SESSION_RECORD,
      status: 'completed',
    });
    previousSession = await previousSessionQuery.sort({ endedAt: -1 });
  }
  if (previousSession?.sessionExercises?.length) {
    const existingSnapshot = plainObject(previousSession.planSnapshot);
    const hasSnapshot = Boolean(existingSnapshot?.exercises?.length);
    const copiedExercises = previousSession.sessionExercises.map(
      (exercise, index) => copySessionExercise(exercise, index, !hasSnapshot)
    );
    const planSnapshot = hasSnapshot
      ? existingSnapshot
      : {
        name: previousSession.planNameSnapshot || 'Previous workout',
        day: previousSession.splitDay || 'monday',
        dayTitle: previousSession.splitDayTitle || '',
        exercises: copiedExercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set) => ({
            completed: false,
            ...(set.targetMinReps !== undefined ? { targetMinReps: set.targetMinReps } : {}),
            ...(set.targetMaxReps !== undefined ? { targetMaxReps: set.targetMaxReps } : {}),
          })),
        })),
      };
    return {
      planNameSnapshot: previousSession.planNameSnapshot || planSnapshot.name,
      splitId: previousSession.splitId,
      splitDay: previousSession.splitDay,
      planSnapshot,
      sessionExercises: copiedExercises,
    };
  }

  const latestWorkoutQuery = WorkoutLog.findOne({
    userId,
    recordType: { $ne: 'session' },
    ...(sourceSessionId ? { sessionId: sourceSessionId } : {}),
  });
  const latestWorkout = await latestWorkoutQuery.sort({ workoutDate: -1, _id: -1 });
  if (!latestWorkout) {
    throw new ApiError(
      sourceSessionId ? 404 : 400,
      sourceSessionId
        ? 'The selected workout is not available to repeat'
        : 'There is no previous workout to repeat. Start an empty workout instead.'
    );
  }
  return makeRepeatSnapshotFromLegacy(userId, latestWorkout);
};

const activePlanForToday = async (userId, splitId, timeZone) => {
  const split = await WorkoutSplit.findOne({ _id: splitId, userId, isActive: true });
  if (!split) throw new ApiError(404, 'Active workout split not found');
  const day = getWeekdayInTimeZone(new Date(), timeZone);
  const splitDay = split.days.find((item) => item.day === day);
  if (!splitDay || splitDay.isRest) {
    throw new ApiError(400, 'A rest day cannot be started as a workout');
  }
  return { split, day, splitDay };
};

const conflictForActiveSession = () => (
  new ApiError(409, 'Another workout is already in progress')
);

const hasCompletedWorkoutToday = async (userId, timeZone, now = new Date()) => {
  const earliestRelevantDate = new Date(now);
  earliestRelevantDate.setUTCHours(0, 0, 0, 0);
  earliestRelevantDate.setUTCDate(earliestRelevantDate.getUTCDate() - 1);
  const todayKey = getDateKeyInTimeZone(now, timeZone);
  const [completedSession, legacyWorkout] = await Promise.all([
    WorkoutLog.findOne(
      {
        userId,
        ...SESSION_RECORD,
        status: 'completed',
        endedAt: { $gte: earliestRelevantDate, $lte: now },
      },
      null,
      { sort: { endedAt: -1 } }
    ),
    WorkoutLog.findOne(
      {
        userId,
        recordType: { $ne: 'session' },
        workoutDate: { $gte: earliestRelevantDate, $lte: now },
      },
      null,
      { sort: { workoutDate: -1 } }
    ),
  ]);
  const completedAt = completedSession?.endedAt || completedSession?.startedAt;
  const legacyWorkoutAt = legacyWorkout?.workoutDate;

  return Boolean(
    (completedAt && getDateKeyInTimeZone(completedAt, timeZone) === todayKey)
    || (legacyWorkoutAt && getDateKeyInTimeZone(legacyWorkoutAt, timeZone) === todayKey)
  );
};

export const startWorkoutSession = async (userId, data) => {
  const existing = await findSession(userId, data.sessionId);
  if (existing) {
    if (existing.status === 'in_progress') return existing;
    throw new ApiError(409, 'This workout session has already ended');
  }

  const active = await WorkoutLog.findOne({ userId, ...ACTIVE_SESSION });
  if (active) throw conflictForActiveSession();

  const now = new Date();
  if (await hasCompletedWorkoutToday(userId, data.timeZone || 'UTC', now)) {
    throw new ApiError(409, 'You already completed today’s workout');
  }

  const sessionData = {
    recordType: 'session',
    userId,
    sessionId: data.sessionId,
    status: 'in_progress',
    mode: data.mode,
    revision: 0,
    startedAt: now,
    weightUnit: data.weightUnit,
    ...(data.timeZone ? { timeZone: data.timeZone } : {}),
    sessionExercises: [],
  };

  if (data.mode === 'plan') {
    const { split, day, splitDay } = await activePlanForToday(userId, data.splitId, data.timeZone);
    sessionData.splitId = split._id;
    sessionData.splitDay = day;
    sessionData.splitDayTitle = splitDay.title;
    sessionData.planNameSnapshot = split.name;
    sessionData.timeZone = data.timeZone;
    sessionData.planSnapshot = await makePlanSnapshot(userId, split, day, splitDay);
    sessionData.sessionExercises = sessionData.planSnapshot.exercises.map(copySessionExercise);
  } else if (data.mode === 'repeat_last') {
    Object.assign(sessionData, await makeRepeatSnapshot(userId, data.sourceSessionId));
  }

  try {
    return await WorkoutLog.create(sessionData);
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const created = await findSession(userId, data.sessionId);
    if (created?.status === 'in_progress') return created;
    const currentActive = await WorkoutLog.findOne({ userId, ...ACTIVE_SESSION });
    if (currentActive) throw conflictForActiveSession();
    throw error;
  }
};

export const getActiveWorkoutSession = async (userId) => (
  WorkoutLog.findOne({ userId, ...ACTIVE_SESSION }).sort({ startedAt: -1 })
);

export const getWorkoutSession = async (userId, sessionId) => {
  const session = await findSession(userId, sessionId);
  if (!session) throw new ApiError(404, 'Workout session not found');
  return session;
};

const resolveExerciseDetails = async (userId, exercise, session) => {
  if (exercise.planExerciseIndex !== undefined) {
    const planned = session.planSnapshot?.exercises?.find(
      (item) => item.planExerciseIndex === exercise.planExerciseIndex
    );
    if (!planned) throw new ApiError(400, 'Choose an exercise from this workout plan');
    if (
      (exercise.exerciseId && String(exercise.exerciseId) !== String(planned.exerciseId))
      || (
        exercise.customExerciseId
        && String(exercise.customExerciseId) !== String(planned.customExerciseId)
      )
    ) {
      throw new ApiError(400, 'Exercise references do not match this workout plan');
    }
    return {
      exerciseId: planned.exerciseId,
      customExerciseId: planned.customExerciseId,
      exerciseName: planned.exerciseName,
      trackingType: planned.trackingType,
      planExerciseIndex: exercise.planExerciseIndex,
    };
  }

  if (exercise.exerciseId) {
    const found = await Exercise.findById(exercise.exerciseId);
    if (!found) throw new ApiError(404, 'Exercise not found');
    return {
      exerciseId: found._id,
      exerciseName: found.name,
      trackingType: resolveTrackingType(found),
    };
  }

  const found = await UserExercise.findOne({ _id: exercise.customExerciseId, userId });
  if (!found) throw new ApiError(404, 'Custom exercise not found');
  return {
    customExerciseId: found._id,
    exerciseName: found.name,
    trackingType: resolveTrackingType(found),
  };
};

const assertSetMatchesTrackingType = (set, trackingType) => {
  const hasDuration = set.durationSeconds !== undefined;
  const hasDistance = set.distanceMeters !== undefined;
  const hasReps = set.reps !== undefined || set.weightKg !== undefined;

  if (trackingType === 'reps' && (hasDuration || hasDistance)) {
    throw new ApiError(400, 'Rep exercises cannot include duration or distance');
  }
  if (trackingType === 'duration' && (hasReps || hasDistance || set.targetMinReps !== undefined)) {
    throw new ApiError(400, 'Duration exercises can only include duration values');
  }
  if (trackingType === 'distance' && (hasReps || hasDuration || set.targetMinReps !== undefined)) {
    throw new ApiError(400, 'Distance exercises can only include distance values');
  }
};

const normalizeSessionExercises = async (userId, session, exercises) => {
  const planExerciseIndexes = new Set();
  const normalized = [];

  for (const exercise of exercises) {
    const details = await resolveExerciseDetails(userId, exercise, session);
    if (details.planExerciseIndex !== undefined) {
      if (planExerciseIndexes.has(details.planExerciseIndex)) {
        throw new ApiError(400, 'A planned exercise can only appear once in the workout');
      }
      planExerciseIndexes.add(details.planExerciseIndex);
    }

    const sets = exercise.sets.map((set) => {
      assertSetMatchesTrackingType(set, details.trackingType);
      return {
        ...set,
        ...(set.weightKg !== undefined ? { weightKg: set.weightKg } : {}),
      };
    });
    normalized.push({
      ...details,
      notes: exercise.notes || '',
      sets,
    });
  }
  return normalized;
};

export const updateWorkoutSession = async (userId, sessionId, data) => {
  const session = await findSession(userId, sessionId);
  if (!session) throw new ApiError(404, 'Workout session not found');
  if (session.status !== 'in_progress') throw new ApiError(409, 'This workout session has ended');
  if (session.revision !== data.revision) {
    throw new ApiError(409, 'This workout changed elsewhere. Reload it before saving again.');
  }

  const sessionExercises = await normalizeSessionExercises(userId, session, data.exercises);
  const update = {
    $set: { sessionExercises },
    $inc: { revision: 1 },
  };
  if (data.notes !== undefined) update.$set.notes = data.notes;

  const saved = await WorkoutLog.findOneAndUpdate(
    {
      userId,
      ...SESSION_RECORD,
      sessionId,
      status: 'in_progress',
      revision: data.revision,
    },
    update,
    { returnDocument: 'after', runValidators: true }
  );
  if (!saved) {
    throw new ApiError(409, 'This workout changed elsewhere. Reload it before saving again.');
  }
  return saved;
};

export const editCompletedWorkoutSession = async (userId, sessionId, data) => {
  const session = await findSession(userId, sessionId);
  if (!session) throw new ApiError(404, 'Workout session not found');
  if (session.status !== 'completed') {
    throw new ApiError(409, 'Only a completed workout can be edited in history');
  }
  if (session.xpAwardState && session.xpAwardState !== 'complete') {
    throw new ApiError(409, 'Workout rewards are still being processed. Try again shortly.');
  }
  if (session.revision !== data.revision) {
    throw new ApiError(409, 'This workout changed elsewhere. Reload it before saving again.');
  }

  const sessionExercises = await normalizeSessionExercises(userId, session, data.exercises);
  const completedSets = sessionExercises.flatMap((exercise) => exercise.sets);
  const hasInvalidSet = sessionExercises.some((exercise) => (
    exercise.sets.some((set) => (
      !set.completed || !setHasRequiredValue(set, exercise.trackingType)
    ))
  ));
  if (!completedSets.length || hasInvalidSet) {
    throw new ApiError(400, 'A saved workout must contain completed sets with valid values');
  }

  const update = {
    $set: { sessionExercises },
    $inc: { revision: 1 },
  };
  if (data.notes !== undefined) update.$set.notes = data.notes;

  const saved = await WorkoutLog.findOneAndUpdate(
    {
      userId,
      ...SESSION_RECORD,
      sessionId,
      status: 'completed',
      revision: data.revision,
    },
    update,
    { returnDocument: 'after', runValidators: true }
  );
  if (!saved) {
    throw new ApiError(409, 'This workout changed elsewhere. Reload it before saving again.');
  }

  await ensureCompatibilityWorkoutLogs(saved);
  await WorkoutLog.deleteMany({
    userId,
    sessionId,
    recordType: 'exercise',
    sessionExerciseIndex: { $gte: sessionExercises.length },
  });
  return saved;
};

const setHasRequiredValue = (set, trackingType) => {
  if (trackingType === 'reps') return set.reps !== undefined;
  if (trackingType === 'duration') return set.durationSeconds !== undefined;
  return set.distanceMeters !== undefined;
};

const finishExercises = (session, incompleteAction) => {
  const finished = [];
  let completedSetCount = 0;

  for (const exercise of session.sessionExercises || []) {
    const sets = [];
    for (const sourceSet of exercise.sets || []) {
      const set = plainObject(sourceSet);
      if (set.completed) {
        if (!setHasRequiredValue(set, exercise.trackingType)) {
          throw new ApiError(400, `Add a ${exercise.trackingType} value for every completed set`);
        }
        sets.push(set);
        completedSetCount += 1;
      } else if (incompleteAction === 'mark_done') {
        if (!setHasRequiredValue(set, exercise.trackingType)) {
          throw new ApiError(400, `Fill in every set or choose “Remove” for incomplete sets`);
        }
        sets.push({ ...set, completed: true });
        completedSetCount += 1;
      }
    }
    if (sets.length) finished.push({ ...plainObject(exercise), sets });
  }

  if (!completedSetCount) {
    throw new ApiError(400, 'Complete at least one set before finishing this workout');
  }
  return finished;
};

const makeCompatibilityWorkout = (session, exercise, sessionExerciseIndex) => ({
  recordType: 'exercise',
  userId: session.userId,
  sessionId: session.sessionId,
  sessionExerciseIndex,
  ...(exercise.exerciseId ? { exerciseId: exercise.exerciseId } : {}),
  ...(exercise.customExerciseId ? { customExerciseId: exercise.customExerciseId } : {}),
  exerciseName: exercise.exerciseName,
  trackingType: exercise.trackingType,
  weightUnit: session.weightUnit || 'kg',
  workoutDate: session.startedAt,
  ...(session.splitId ? { splitId: session.splitId } : {}),
  ...(session.splitDay ? { splitDay: session.splitDay } : {}),
  ...(session.splitDayTitle ? { splitDayTitle: session.splitDayTitle } : {}),
  ...(session.planNameSnapshot ? { planNameSnapshot: session.planNameSnapshot } : {}),
  ...(session.notes ? { notes: session.notes } : {}),
  duration: Math.max(0, Math.round((session.endedAt - session.startedAt) / 60000)),
  sets: exercise.trackingType === 'reps'
    ? exercise.sets.map((set) => ({
      reps: set.reps,
      ...(set.weightKg !== undefined
        ? { weight: session.weightUnit === 'lbs' ? set.weightKg * LBS_PER_KG : set.weightKg }
        : {}),
      ...(set.targetMinReps !== undefined ? { plannedMinReps: set.targetMinReps } : {}),
      ...(set.targetMaxReps !== undefined ? { plannedMaxReps: set.targetMaxReps } : {}),
      ...(set.notes ? { notes: set.notes } : {}),
    }))
    : exercise.sets.map((set) => ({
      ...(set.durationSeconds !== undefined ? { durationSeconds: set.durationSeconds } : {}),
      ...(set.distanceMeters !== undefined ? { distanceMeters: set.distanceMeters } : {}),
      ...(set.notes ? { notes: set.notes } : {}),
    })),
});

const ensureCompatibilityWorkoutLogs = async (session) => {
  for (const [sessionExerciseIndex, exercise] of (session.sessionExercises || []).entries()) {
    const workout = makeCompatibilityWorkout(session, exercise, sessionExerciseIndex);
    await WorkoutLog.updateOne(
      {
        userId: session.userId,
        sessionId: session.sessionId,
        sessionExerciseIndex,
        recordType: 'exercise',
      },
      { $set: workout },
      { upsert: true, runValidators: true }
    );
  }
};

const awardWorkoutSessionXp = async (userId, sessionId) => {
  const staleLock = new Date(Date.now() - XP_LOCK_TIMEOUT_MS);
  const session = await WorkoutLog.findOneAndUpdate(
    {
      userId,
      ...SESSION_RECORD,
      sessionId,
      status: 'completed',
      $or: [
        { xpAwardState: 'pending' },
        { xpAwardState: 'processing', xpAwardStartedAt: { $lt: staleLock } },
      ],
    },
    { $set: { xpAwardState: 'processing', xpAwardStartedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!session) {
    const finished = await findSession(userId, sessionId);
    return finished?.xpAwarded || 0;
  }

  try {
    let xpAwarded = 0;
    const logs = await WorkoutLog.find({
      userId,
      sessionId,
      recordType: 'exercise',
      sessionExerciseIndex: { $exists: true },
    }).sort({ sessionExerciseIndex: 1 });

    for (const workout of logs) {
      const hasNewRecord = workout.exerciseId
        ? await checkPersonalRecord(userId, workout, sessionId)
        : false;
      const workoutXp = await recordXp(
        userId,
        'COMPLETE_WORKOUT',
        hasNewRecord ? 40 : 25,
        `workout-${workout._id}`
      );
      xpAwarded += workoutXp.xpAdded || 0;
      if (hasNewRecord) {
        const prXp = await recordXp(userId, 'NEW_PR_BONUS', 15, `pr-${workout._id}`);
        xpAwarded += prXp.xpAdded || 0;
      }
    }

    await WorkoutLog.updateOne(
      { _id: session._id, userId, ...SESSION_RECORD, status: 'completed' },
      {
        $set: { xpAwardState: 'complete', xpAwarded },
        $unset: { xpAwardStartedAt: 1 },
      }
    );
    return xpAwarded;
  } catch (error) {
    await WorkoutLog.updateOne(
      { _id: session._id, userId, ...SESSION_RECORD, status: 'completed', xpAwardState: 'processing' },
      { $set: { xpAwardState: 'pending' }, $unset: { xpAwardStartedAt: 1 } }
    );
    throw error;
  }
};

export const finishWorkoutSession = async (userId, sessionId, { incompleteAction }) => {
  const session = await findSession(userId, sessionId);
  if (!session) throw new ApiError(404, 'Workout session not found');
  if (session.status === 'skipped') throw new ApiError(409, 'A skipped workout cannot be finished');

  if (session.status === 'in_progress') {
    const endedAt = new Date();
    const sessionExercises = finishExercises(session, incompleteAction);
    const completed = await WorkoutLog.findOneAndUpdate(
      {
        userId,
        ...SESSION_RECORD,
        sessionId,
        status: 'in_progress',
        revision: session.revision,
      },
      {
        $set: {
          status: 'completed',
          sessionExercises,
          endedAt,
          workoutDate: session.startedAt,
        },
      },
      { returnDocument: 'after', runValidators: true }
    );
    if (!completed) {
      const latest = await findSession(userId, sessionId);
      if (latest?.status !== 'completed') {
        throw new ApiError(409, 'This workout changed elsewhere. Reload it before finishing.');
      }
    }
  }

  const completedSession = await findSession(userId, sessionId);
  if (!completedSession || completedSession.status !== 'completed') {
    throw new ApiError(409, 'This workout could not be finished');
  }
  await ensureCompatibilityWorkoutLogs(completedSession);
  const xpAwarded = await awardWorkoutSessionXp(userId, sessionId);
  return {
    session: await findSession(userId, sessionId),
    xpAwarded,
  };
};

const writeLegacySkippedDay = async (userId, session) => {
  if (!session.splitId || !session.timeZone || !session.planSnapshot) return;
  const dateKey = getDateKeyInTimeZone(new Date(), session.timeZone);
  const split = await WorkoutSplit.findOne({ _id: session.splitId, userId });
  if (!split) return;
  await WorkoutDayStatus.findOneAndUpdate(
    { userId, dateKey },
    {
      $set: {
        timeZone: session.timeZone,
        splitId: split._id,
        splitName: session.planNameSnapshot || split.name,
        day: session.splitDay,
        status: 'skipped',
      },
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
};

export const skipWorkoutSession = async (userId, sessionId, { skipReason }) => {
  const session = await findSession(userId, sessionId);
  if (!session) throw new ApiError(404, 'Workout session not found');
  if (session.status === 'completed') throw new ApiError(409, 'A completed workout cannot be skipped');

  let skipped = session;
  if (session.status === 'in_progress') {
    if (
      session.timeZone
      && getDateKeyInTimeZone(new Date(), session.timeZone)
        !== getDateKeyInTimeZone(session.startedAt, session.timeZone)
    ) {
      throw new ApiError(400, 'Only today’s workout can be skipped');
    }
    skipped = await WorkoutLog.findOneAndUpdate(
      {
        userId,
        ...SESSION_RECORD,
        sessionId,
        status: 'in_progress',
        revision: session.revision,
      },
      {
        $set: {
          status: 'skipped',
          endedAt: new Date(),
          xpAwardState: 'not_applicable',
          xpAwarded: 0,
          ...(skipReason ? { skipReason } : {}),
        },
      },
      { returnDocument: 'after', runValidators: true }
    );
    if (!skipped) {
      const latest = await findSession(userId, sessionId);
      if (latest?.status === 'skipped') skipped = latest;
      else throw new ApiError(409, 'This workout changed elsewhere. Reload it before skipping.');
    }
  }

  await writeLegacySkippedDay(userId, skipped);
  return skipped;
};

export const createSkippedWorkoutSession = async (userId, data) => {
  const existing = await findSession(userId, data.sessionId);
  if (existing) {
    if (existing.status === 'skipped') {
      await writeLegacySkippedDay(userId, existing);
      return existing;
    }
    throw new ApiError(409, 'This workout session has already started or ended');
  }
  const active = await WorkoutLog.findOne({ userId, ...ACTIVE_SESSION });
  if (active) throw conflictForActiveSession();

  const now = new Date();
  const sessionData = {
    recordType: 'session',
    userId,
    sessionId: data.sessionId,
    status: 'skipped',
    mode: data.splitId ? 'plan' : 'empty',
    revision: 0,
    startedAt: now,
    endedAt: now,
    skipReason: data.skipReason,
    xpAwardState: 'not_applicable',
    xpAwarded: 0,
    ...(data.timeZone ? { timeZone: data.timeZone } : {}),
    sessionExercises: [],
  };
  if (data.splitId) {
    const { split, day, splitDay } = await activePlanForToday(userId, data.splitId, data.timeZone);
    sessionData.splitId = split._id;
    sessionData.splitDay = day;
    sessionData.splitDayTitle = splitDay.title;
    sessionData.planNameSnapshot = split.name;
    sessionData.timeZone = data.timeZone;
    sessionData.planSnapshot = await makePlanSnapshot(userId, split, day, splitDay);
  }

  try {
    const skipped = await WorkoutLog.create(sessionData);
    await writeLegacySkippedDay(userId, skipped);
    return skipped;
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const existing = await findSession(userId, data.sessionId);
    if (existing?.status === 'skipped') {
      await writeLegacySkippedDay(userId, existing);
      return existing;
    }
    if (await WorkoutLog.findOne({ userId, ...ACTIVE_SESSION })) {
      throw conflictForActiveSession();
    }
    throw error;
  }
};

export const deleteWorkoutSession = async (userId, sessionId) => {
  const existing = await findSession(userId, sessionId);
  if (!existing) throw new ApiError(404, 'Workout session not found');
  if (
    existing.status === 'completed'
    && existing.xpAwardState
    && existing.xpAwardState !== 'complete'
  ) {
    throw new ApiError(409, 'Workout rewards are still being processed. Try deleting again shortly.');
  }

  await WorkoutLog.deleteMany({
    userId,
    sessionId,
    recordType: 'exercise',
    sessionExerciseIndex: { $exists: true },
  });
  const deleted = await WorkoutLog.findOneAndDelete({
    userId,
    ...SESSION_RECORD,
    sessionId,
    revision: existing.revision,
  });
  if (!deleted) {
    throw new ApiError(409, 'This workout changed elsewhere. Reload it before deleting.');
  }
  return deleted;
};

export const getWorkoutSessions = async (userId, days = 30) => {
  const filter = { userId, ...SESSION_RECORD };
  if (days > 0) {
    const startDate = new Date();
    startDate.setUTCDate(startDate.getUTCDate() - days);
    filter.startedAt = { $gte: startDate };
  }
  return WorkoutLog.find(filter).sort({ startedAt: -1, _id: -1 });
};
