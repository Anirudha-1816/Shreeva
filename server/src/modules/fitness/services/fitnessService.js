import mongoose from 'mongoose';
import {
  Exercise,
  UserExercise,
  WorkoutPlan,
  WorkoutLog,
  WorkoutDayStatus,
  BodyMetric,
  WorkoutSplit,
} from '../models/exercise.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { deleteBodyMetricPhotosForUser } from './bodyMetricPhotoService.js';

const PREDEFINED_WORKOUT_SPLITS = [
  {
    id: 'push-pull-legs',
    name: 'Push/Pull/Legs',
    days: [
      { day: 'monday', title: 'Push', isRest: false, exercises: [
        { name: 'Barbell Bench Press', sets: 3, minReps: 8, maxReps: 12, description: 'Chest, shoulders, and triceps.' },
        { name: 'Overhead Press', sets: 3, minReps: 8, maxReps: 12, description: 'Use a controlled range of motion.' },
        { name: 'Triceps Pushdown', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'tuesday', title: 'Pull', isRest: false, exercises: [
        { name: 'Lat Pulldown', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Seated Cable Row', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Dumbbell Curl', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'wednesday', title: 'Legs', isRest: false, exercises: [
        { name: 'Barbell Squat', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Romanian Deadlift', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Calf Raise', sets: 3, minReps: 12, maxReps: 20, description: '' },
      ] },
      { day: 'thursday', title: 'Push', isRest: false, exercises: [
        { name: 'Incline Dumbbell Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Lateral Raise', sets: 3, minReps: 12, maxReps: 15, description: '' },
        { name: 'Overhead Triceps Extension', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'friday', title: 'Pull', isRest: false, exercises: [
        { name: 'Chest-Supported Row', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Face Pull', sets: 3, minReps: 12, maxReps: 15, description: '' },
        { name: 'Hammer Curl', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'saturday', title: 'Legs', isRest: false, exercises: [
        { name: 'Leg Press', sets: 3, minReps: 10, maxReps: 15, description: '' },
        { name: 'Leg Curl', sets: 3, minReps: 10, maxReps: 15, description: '' },
        { name: 'Calf Raise', sets: 3, minReps: 12, maxReps: 20, description: '' },
      ] },
      { day: 'sunday', title: 'Rest', isRest: true, exercises: [] },
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper/Lower',
    days: [
      { day: 'monday', title: 'Upper', isRest: false, exercises: [
        { name: 'Barbell Bench Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Lat Pulldown', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Dumbbell Shoulder Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Dumbbell Curl', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'tuesday', title: 'Lower', isRest: false, exercises: [
        { name: 'Barbell Squat', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Romanian Deadlift', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Calf Raise', sets: 3, minReps: 12, maxReps: 20, description: '' },
      ] },
      { day: 'wednesday', title: 'Rest', isRest: true, exercises: [] },
      { day: 'thursday', title: 'Upper', isRest: false, exercises: [
        { name: 'Incline Dumbbell Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Seated Cable Row', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Lateral Raise', sets: 3, minReps: 12, maxReps: 15, description: '' },
        { name: 'Triceps Pushdown', sets: 3, minReps: 10, maxReps: 15, description: '' },
      ] },
      { day: 'friday', title: 'Lower', isRest: false, exercises: [
        { name: 'Leg Press', sets: 3, minReps: 10, maxReps: 15, description: '' },
        { name: 'Leg Curl', sets: 3, minReps: 10, maxReps: 15, description: '' },
        { name: 'Calf Raise', sets: 3, minReps: 12, maxReps: 20, description: '' },
      ] },
      { day: 'saturday', title: 'Rest', isRest: true, exercises: [] },
      { day: 'sunday', title: 'Rest', isRest: true, exercises: [] },
    ],
  },
  {
    id: 'full-body',
    name: 'Full Body',
    days: [
      { day: 'monday', title: 'Full Body', isRest: false, exercises: [
        { name: 'Goblet Squat', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Dumbbell Bench Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Seated Cable Row', sets: 3, minReps: 8, maxReps: 12, description: '' },
      ] },
      { day: 'tuesday', title: 'Rest', isRest: true, exercises: [] },
      { day: 'wednesday', title: 'Full Body', isRest: false, exercises: [
        { name: 'Romanian Deadlift', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Overhead Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Lat Pulldown', sets: 3, minReps: 8, maxReps: 12, description: '' },
      ] },
      { day: 'thursday', title: 'Rest', isRest: true, exercises: [] },
      { day: 'friday', title: 'Full Body', isRest: false, exercises: [
        { name: 'Leg Press', sets: 3, minReps: 10, maxReps: 15, description: '' },
        { name: 'Incline Dumbbell Press', sets: 3, minReps: 8, maxReps: 12, description: '' },
        { name: 'Dumbbell Row', sets: 3, minReps: 8, maxReps: 12, description: '' },
      ] },
      { day: 'saturday', title: 'Rest', isRest: true, exercises: [] },
      { day: 'sunday', title: 'Rest', isRest: true, exercises: [] },
    ],
  },
];

export const getPredefinedSplits = () => PREDEFINED_WORKOUT_SPLITS;

export const usePredefinedSplit = async (userId, predefinedId) => {
  const predefinedSplit = PREDEFINED_WORKOUT_SPLITS.find(({ id }) => id === predefinedId);
  if (!predefinedSplit) throw new ApiError(404, 'Predefined workout split not found');

  await WorkoutSplit.updateMany({ userId, isActive: true }, { $set: { isActive: false } });
  return WorkoutSplit.create({
    userId,
    name: predefinedSplit.name,
    isActive: true,
    days: predefinedSplit.days,
  });
};

export const getWorkoutSplits = async (userId) => (
  WorkoutSplit.find({ userId }).sort({ createdAt: -1 })
);

export const createWorkoutSplit = async (userId, data) => (
  WorkoutSplit.create({ ...data, userId, isActive: false })
);

export const updateWorkoutSplit = async (userId, splitId, data) => {
  const split = await WorkoutSplit.findOneAndUpdate(
    { _id: splitId, userId },
    { $set: data },
    { returnDocument: 'after', runValidators: true }
  );
  if (!split) throw new ApiError(404, 'Workout split not found');
  return split;
};

export const deleteWorkoutSplit = async (userId, splitId) => {
  const split = await WorkoutSplit.findOneAndDelete({ _id: splitId, userId });
  if (!split) throw new ApiError(404, 'Workout split not found');
  return split;
};

export const setActiveWorkoutSplit = async (userId, splitId) => {
  const split = await WorkoutSplit.findOne({ _id: splitId, userId });
  if (!split) throw new ApiError(404, 'Workout split not found');
  if (split.isActive) return split;

  await WorkoutSplit.updateMany({ userId, isActive: true }, { $set: { isActive: false } });
  split.isActive = true;
  await split.save();
  return split;
};

export const getExercises = async (userId) => {
  const [exercises, customExercises] = await Promise.all([
    Exercise.find({}),
    UserExercise.find({ userId }).sort({ name: 1 }),
  ]);
  return [
    ...exercises,
    ...customExercises.map((exercise) => ({
      _id: exercise._id,
      customExerciseId: exercise._id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      trackingType: exercise.trackingType,
      notes: exercise.notes,
    })),
  ];
};

export const searchExercises = async (query) => {
  const exercises = await Exercise.find({
    $or: [
      { name: { $regex: query, $options: 'i' } },
      { muscleGroup: { $regex: query, $options: 'i' } },
    ],
  });
  return exercises;
};

export const createCustomExercise = async (userId, data) => {
  const exercise = await UserExercise.create({ ...data, userId });
  return exercise;
};

export const logWorkout = async (userId, data) => {
  if (data.splitId) {
    const split = await WorkoutSplit.findOne({ _id: data.splitId, userId, isActive: true });
    if (!split) throw new ApiError(404, 'Active workout plan not found');
    const splitDay = split.days.find((day) => (
      day.title === data.splitDayTitle
      && (!data.splitDay || day.day === data.splitDay)
    ));
    if (!splitDay) {
      throw new ApiError(400, 'Workout split day does not belong to this split');
    }
    if (data.timeZone && data.splitDay !== getWeekdayInTimeZone(new Date(), data.timeZone)) {
      throw new ApiError(400, 'Workout logs must use the current local split day');
    }

    const plannedExercise = Number.isInteger(data.splitExerciseIndex)
      ? splitDay.exercises[data.splitExerciseIndex]
      : splitDay.exercises.find(
        (exercise) => exercise.name.toLowerCase() === data.exerciseName.trim().toLowerCase()
      );
    if (!plannedExercise || plannedExercise.name.toLowerCase() !== data.exerciseName.trim().toLowerCase()) {
      throw new ApiError(400, 'Choose an exercise from the selected workout split day');
    }
    if (data.sets.length !== plannedExercise.sets) {
      throw new ApiError(400, 'Logged set count must match the workout plan');
    }
    const hasIncorrectRepRange = data.sets.some((set) => (
      set.plannedMinReps !== plannedExercise.minReps
      || set.plannedMaxReps !== plannedExercise.maxReps
    ));
    if (hasIncorrectRepRange) {
      throw new ApiError(400, 'Planned rep ranges must match the workout split');
    }
  } else {
    const activeSplit = await WorkoutSplit.findOne({ userId, isActive: true });
    if (!activeSplit) {
      throw new ApiError(400, 'Choose an active training plan before logging a workout');
    }
  }

  const workout = await WorkoutLog.create({ ...data, userId });

  // Award XP
  const hasNewRecord = await checkPersonalRecord(userId, workout);
  const xpAward = hasNewRecord ? 40 : 25; // PR bonus included in 25

  await recordXp(
    userId,
    'COMPLETE_WORKOUT',
    xpAward,
    `workout-${workout._id}`
  );

  // Award PR bonus if applicable
  if (hasNewRecord) {
    await recordXp(
      userId,
      'NEW_PR_BONUS',
      15,
      `pr-${workout._id}`
    );
  }

  return workout;
};

export const checkPersonalRecord = async (userId, currentWorkout, excludeSessionId) => {
  // Simplified: check if this was the first workout of this exercise
  const existing = await WorkoutLog.findOne({
    userId,
    exerciseId: currentWorkout.exerciseId,
    recordType: { $ne: 'session' },
    ...(excludeSessionId ? { sessionId: { $ne: excludeSessionId } } : {}),
  }).sort({ workoutDate: 1 });

  return !existing || currentWorkout.sets[0]?.reps > (existing.sets[0]?.reps || 0);
};

export const getWorkoutHistory = async (userId, days = 30) => {
  const filter = { userId, recordType: { $ne: 'session' } };
  if (days > 0) {
    const startDate = new Date();
    startDate.setUTCDate(startDate.getUTCDate() - days);
    filter.workoutDate = { $gte: startDate };
  }

  return WorkoutLog.find(filter).sort({ workoutDate: -1, _id: -1 });
};

export const deleteWorkoutProgress = async (userId) => {
  await deleteBodyMetricPhotosForUser(userId);
  const session = await mongoose.startSession();
  let deletedCounts;
  try {
    await session.withTransaction(async () => {
      const workouts = await WorkoutLog.deleteMany({ userId }, { session });
      const skippedDays = await WorkoutDayStatus.deleteMany({ userId }, { session });
      const bodyMetrics = await BodyMetric.deleteMany({ userId }, { session });
      deletedCounts = {
        workoutsDeleted: workouts.deletedCount,
        skippedDaysDeleted: skippedDays.deletedCount,
        bodyMetricsDeleted: bodyMetrics.deletedCount,
      };
    });
    return deletedCounts;
  } finally {
    await session.endSession();
  }
};

export const getDateKeyInTimeZone = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const getWeekdayInTimeZone = (date, timeZone) => new Intl.DateTimeFormat('en-US', {
  timeZone,
  weekday: 'long',
}).format(date).toLowerCase();

const getActiveTrainingDay = async (userId, splitId, timeZone) => {
  const split = await WorkoutSplit.findOne({ _id: splitId, userId, isActive: true });
  if (!split) throw new ApiError(404, 'Active workout split not found');

  const day = getWeekdayInTimeZone(new Date(), timeZone);
  const splitDay = split.days.find((item) => item.day === day);
  if (!splitDay || splitDay.isRest) {
    throw new ApiError(400, 'A rest day cannot be skipped');
  }

  return { split, day, splitDay };
};

export const getSkippedWorkoutDays = async (userId) => (
  WorkoutDayStatus.find({ userId }).sort({ dateKey: -1 })
);

export const skipWorkoutDay = async (userId, { dateKey, timeZone, splitId }) => {
  if (dateKey !== getDateKeyInTimeZone(new Date(), timeZone)) {
    throw new ApiError(400, 'Only today’s workout can be skipped');
  }

  const { split, day } = await getActiveTrainingDay(userId, splitId, timeZone);

  return WorkoutDayStatus.findOneAndUpdate(
    { userId, dateKey },
    {
      $set: {
        timeZone,
        splitId: split._id,
        splitName: split.name,
        day,
        status: 'skipped',
      },
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
};

export const skipWorkoutExercise = async (
  userId,
  { dateKey, timeZone, splitId, exerciseIndex, exerciseName }
) => {
  if (dateKey !== getDateKeyInTimeZone(new Date(), timeZone)) {
    throw new ApiError(400, 'Only today’s exercises can be skipped');
  }

  const { split, day, splitDay } = await getActiveTrainingDay(userId, splitId, timeZone);
  const exercise = splitDay.exercises[exerciseIndex];
  if (!exercise || exercise.name.toLowerCase() !== exerciseName.trim().toLowerCase()) {
    throw new ApiError(400, 'Choose an exercise from the selected workout split day');
  }

  const existingStatus = await WorkoutDayStatus.findOne({ userId, dateKey });
  if (existingStatus?.status === 'skipped') {
    throw new ApiError(409, 'Today’s workout has already been skipped');
  }

  return WorkoutDayStatus.findOneAndUpdate(
    { userId, dateKey },
    {
      $set: {
        timeZone,
        splitId: split._id,
        splitName: split.name,
        day,
        status: 'partial',
      },
      $addToSet: { skippedExercises: { exerciseIndex, name: exercise.name } },
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
};

export const recordBodyMetric = async (userId, data) => {
  const metric = await BodyMetric.create({ ...data, userId });
  return metric;
};

export const updateBodyMetric = async (userId, metricId, data) => {
  const metric = await BodyMetric.findOneAndUpdate(
    { userId, _id: metricId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!metric) throw new ApiError(404, 'Body metric not found.');
  return metric;
};

export const getBodyMetrics = async (userId, days = 90) => {
  const startDate = new Date();
  startDate.setUTCDate(startDate.getUTCDate() - days);

  const metrics = await BodyMetric.find({
    userId,
    date: { $gte: startDate },
  }).sort({ date: -1 });

  return metrics;
};