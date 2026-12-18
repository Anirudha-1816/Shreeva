import { z } from 'zod';
import { dateInputSchema, objectIdSchema } from '../../../utils/requestSchemas.js';

export const customExerciseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  muscleGroup: z.string().trim().min(1).max(80),
  trackingType: z.enum(['reps', 'duration', 'distance']).optional().default('reps'),
  notes: z.string().trim().optional(),
});

const timeZoneSchema = z.string().trim().min(1).max(100).refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Enter a valid time zone');

export const workoutLogSchema = z.object({
  sessionId: z.string().uuid().optional(),
  timeZone: timeZoneSchema.optional(),
  exerciseId: objectIdSchema.optional(),
  splitId: objectIdSchema.optional(),
  splitDay: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).optional(),
  splitDayTitle: z.string().trim().max(120).optional(),
  splitExerciseIndex: z.coerce.number().int().min(0).optional(),
  weightUnit: z.enum(['kg', 'lbs']).optional(),
  exerciseName: z.string().trim().min(1).max(120),
  sets: z.array(z.object({
    reps: z.coerce.number().positive(),
    plannedMinReps: z.coerce.number().int().min(1).optional(),
    plannedMaxReps: z.coerce.number().int().min(1).optional(),
    weight: z.coerce.number().min(0).optional(),
    duration: z.coerce.number().positive().optional(),
    notes: z.string().trim().optional(),
  }).refine((set) => (
    (set.plannedMinReps === undefined) === (set.plannedMaxReps === undefined)
    && (set.plannedMinReps === undefined || set.plannedMinReps <= set.plannedMaxReps)
  ), {
    message: 'Planned rep range must include a valid minimum and maximum',
    path: ['plannedMaxReps'],
  })).min(1),
  workoutDate: dateInputSchema.optional(),
  notes: z.string().trim().optional(),
  duration: z.coerce.number().positive().optional(),
}).refine((workout) => (
  (workout.splitId === undefined) === (workout.splitDayTitle === undefined)
  && (workout.splitDay === undefined || workout.splitId !== undefined)
  && (workout.splitExerciseIndex === undefined || workout.splitId !== undefined)
), {
  message: 'Split reference, day, and title must be provided together',
  path: ['splitId'],
}).refine((workout) => (
  workout.timeZone === undefined || (workout.splitId !== undefined && workout.splitDay !== undefined)
), {
  message: 'A time zone requires a workout split day',
  path: ['timeZone'],
});

export const skipWorkoutDaySchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date'),
  timeZone: timeZoneSchema,
  splitId: objectIdSchema,
});

export const skipWorkoutExerciseSchema = skipWorkoutDaySchema.extend({
  exerciseIndex: z.coerce.number().int().min(0),
  exerciseName: z.string().trim().min(1).max(120),
});

export const bodyMetricSchema = z.object({
  date: dateInputSchema.optional(),
  weight: z.coerce.number().min(10).max(500).optional(),
  chest: z.coerce.number().positive().optional(),
  waist: z.coerce.number().positive().optional(),
  hips: z.coerce.number().positive().optional(),
  arms: z.coerce.number().positive().optional(),
  legs: z.coerce.number().positive().optional(),
  notes: z.string().trim().optional(),
}).refine((value) => ['weight', 'chest', 'waist', 'hips', 'arms', 'legs'].some((key) => value[key] !== undefined), {
  message: 'At least one body measurement is required',
});

const workoutSplitDaySchema = z.object({
  day: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
  title: z.string().trim().max(120).optional().default(''),
  isRest: z.boolean().optional().default(false),
  exercises: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    sets: z.coerce.number().int().min(1),
    minReps: z.coerce.number().int().min(1),
    maxReps: z.coerce.number().int().min(1),
    description: z.string().trim().max(500).optional().default(''),
  }).refine((exercise) => exercise.minReps <= exercise.maxReps, {
    message: 'Minimum reps cannot exceed maximum reps',
    path: ['maxReps'],
  })).optional().default([]),
}).refine((day) => !day.isRest || day.exercises.length === 0, {
  message: 'Rest days cannot include exercises',
  path: ['exercises'],
});

export const workoutSplitSchema = z.object({
  name: z.string().trim().min(1).max(120),
  days: z.array(workoutSplitDaySchema).length(7),
}).refine((split) => {
  const days = split.days.map(({ day }) => day);
  return new Set(days).size === 7;
}, {
  message: 'Each weekday must be included exactly once',
  path: ['days'],
});

const optionalSessionNumber = (schema) => z.preprocess(
  (value) => value === '' || value === null ? undefined : value,
  schema.optional()
);

const workoutSessionSetSchema = z.object({
  completed: z.boolean().optional().default(false),
  reps: optionalSessionNumber(z.coerce.number().int().min(1).max(1000)),
  weightKg: optionalSessionNumber(z.coerce.number().min(0).max(1000)),
  durationSeconds: optionalSessionNumber(z.coerce.number().int().min(1).max(86400)),
  distanceMeters: optionalSessionNumber(z.coerce.number().min(1).max(1000000)),
  targetMinReps: optionalSessionNumber(z.coerce.number().int().min(1).max(100)),
  targetMaxReps: optionalSessionNumber(z.coerce.number().int().min(1).max(100)),
  notes: z.string().trim().max(500).optional(),
}).strict().refine((set) => (
  (set.targetMinReps === undefined) === (set.targetMaxReps === undefined)
  && (set.targetMinReps === undefined || set.targetMinReps <= set.targetMaxReps)
), {
  message: 'Enter a valid target rep range',
  path: ['targetMaxReps'],
});

const workoutSessionExerciseSchema = z.object({
  exerciseId: objectIdSchema.optional(),
  customExerciseId: objectIdSchema.optional(),
  planExerciseIndex: z.coerce.number().int().min(0).max(99).optional(),
  sets: z.array(workoutSessionSetSchema).max(100).default([]),
  notes: z.string().trim().max(500).optional(),
}).strict().refine((exercise) => (
  !(exercise.exerciseId && exercise.customExerciseId)
  && (
    exercise.planExerciseIndex !== undefined
    || Boolean(exercise.exerciseId || exercise.customExerciseId)
  )
), {
  message: 'Choose an exercise from the library or active plan',
  path: ['exerciseId'],
});

export const startWorkoutSessionSchema = z.object({
  sessionId: z.string().uuid(),
  mode: z.enum(['empty', 'plan', 'repeat_last']),
  sourceSessionId: z.string().uuid().optional(),
  splitId: objectIdSchema.optional(),
  timeZone: timeZoneSchema.optional(),
  weightUnit: z.enum(['kg', 'lbs']).optional().default('kg'),
}).refine((session) => (
  session.mode === 'plan'
    ? Boolean(session.splitId && session.timeZone)
    : !session.splitId
), {
  message: 'Only a plan workout can include a split',
  path: ['splitId'],
}).refine((session) => (
  session.sourceSessionId === undefined || session.mode === 'repeat_last'
), {
  message: 'Only a repeated workout can include a source session',
  path: ['sourceSessionId'],
});

export const updateWorkoutSessionSchema = z.object({
  revision: z.coerce.number().int().min(0),
  exercises: z.array(workoutSessionExerciseSchema).max(100),
  notes: z.string().trim().max(5000).optional(),
}).refine((session) => (
  session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0) <= 500
), {
  message: 'A workout can contain no more than 500 sets',
  path: ['exercises'],
});

export const finishWorkoutSessionSchema = z.object({
  incompleteAction: z.enum(['mark_done', 'remove']),
});

export const workoutSessionIdSchema = z.string().uuid();

export const skipWorkoutSessionSchema = z.object({
  skipReason: z.enum(['rest_day', 'sick', 'busy', 'injury', 'other']).optional(),
});

export const createSkippedWorkoutSessionSchema = z.object({
  sessionId: z.string().uuid(),
  skipReason: z.enum(['rest_day', 'sick', 'busy', 'injury', 'other']).optional(),
  splitId: objectIdSchema.optional(),
  timeZone: timeZoneSchema.optional(),
}).refine((session) => (
  session.splitId === undefined || session.timeZone !== undefined
), {
  message: 'A planned skip requires a time zone',
  path: ['splitId'],
});
