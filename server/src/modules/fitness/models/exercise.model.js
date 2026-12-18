import mongoose from 'mongoose';

// Exercise library (seeded with defaults)
const exerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    muscleGroup: { type: String, enum: ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio', 'full_body'], required: true },
    equipment: { type: String, enum: ['barbell', 'dumbbell', 'kettlebell', 'bodyweight', 'machine', 'resistance_band', 'none'], default: 'bodyweight' },
    trackingType: { type: String, enum: ['reps', 'duration', 'distance'] },
    isDefault: { type: Boolean, default: false },
  }
);

export const Exercise = mongoose.model('Exercise', exerciseSchema);

// Custom user exercises
const userExerciseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    muscleGroup: { type: String, required: true, trim: true },
    trackingType: { type: String, enum: ['reps', 'duration', 'distance'], default: 'reps' },
    notes: { type: String, trim: true },
  }
);

export const UserExercise = mongoose.model('UserExercise', userExerciseSchema);

// Workout plan
const workoutPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    day: { type: String, enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] },
    exercises: [{
      exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
      type: { type: String, enum: ['default', 'custom'], default: 'default' },
      customExerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserExercise' },
      sets: { type: Number, default: 3 },
      reps: { type: Number, default: 12 },
      weight: { type: Number, default: 0 },
      rest: { type: Number, default: 60 }, // seconds
    }],
  }
);

export const WorkoutPlan = mongoose.model('WorkoutPlan', workoutPlanSchema);

const splitExerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sets: { type: Number, required: true, min: 1 },
    minReps: { type: Number, required: true, min: 1 },
    maxReps: { type: Number, required: true, min: 1 },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const splitDaySchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true,
    },
    title: { type: String, trim: true, default: '' },
    isRest: { type: Boolean, default: false },
    exercises: { type: [splitExerciseSchema], default: [] },
  },
  { _id: false }
);

const workoutSplitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: false },
    days: { type: [splitDaySchema], required: true },
  },
  { timestamps: true }
);

workoutSplitSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

export const WorkoutSplit = mongoose.model('WorkoutSplit', workoutSplitSchema);

const workoutSessionSetSchema = new mongoose.Schema(
  {
    completed: { type: Boolean, default: false },
    reps: { type: Number, min: 1, max: 1000 },
    weightKg: { type: Number, min: 0, max: 1000 },
    durationSeconds: { type: Number, min: 1, max: 86400 },
    distanceMeters: { type: Number, min: 1, max: 1000000 },
    targetMinReps: { type: Number, min: 1, max: 100 },
    targetMaxReps: { type: Number, min: 1, max: 100 },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const workoutSessionExerciseSchema = new mongoose.Schema(
  {
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
    customExerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserExercise' },
    planExerciseIndex: { type: Number, min: 0 },
    exerciseName: { type: String, required: true, trim: true },
    trackingType: { type: String, enum: ['reps', 'duration', 'distance'], required: true },
    notes: { type: String, trim: true, maxlength: 500 },
    sets: { type: [workoutSessionSetSchema], default: [] },
  },
  { _id: false }
);

const workoutPlanSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true,
    },
    dayTitle: { type: String, trim: true, default: '' },
    exercises: { type: [workoutSessionExerciseSchema], default: [] },
  },
  { _id: false }
);

// Workout log
const workoutLogSchema = new mongoose.Schema(
  {
    recordType: { type: String, enum: ['exercise', 'session'] },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: {
      type: String,
      trim: true,
      required() { return this.recordType === 'session'; },
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'skipped'],
      required() { return this.recordType === 'session'; },
    },
    mode: {
      type: String,
      enum: ['empty', 'plan', 'repeat_last'],
      required() { return this.recordType === 'session'; },
    },
    revision: { type: Number, min: 0 },
    startedAt: {
      type: Date,
      required() { return this.recordType === 'session'; },
    },
    endedAt: {
      type: Date,
      required() { return this.recordType === 'session' && this.status !== 'in_progress'; },
    },
    timeZone: { type: String, trim: true },
    skipReason: { type: String, enum: ['rest_day', 'sick', 'busy', 'injury', 'other'] },
    planNameSnapshot: { type: String, trim: true },
    planSnapshot: { type: workoutPlanSnapshotSchema },
    sessionExercises: { type: [workoutSessionExerciseSchema], default: undefined },
    xpAwardState: {
      type: String,
      enum: ['pending', 'processing', 'complete', 'not_applicable'],
      default() {
        if (this.recordType !== 'session') return undefined;
        return this.status === 'skipped' ? 'not_applicable' : 'pending';
      },
    },
    xpAwarded: { type: Number, min: 0 },
    xpAwardStartedAt: { type: Date },
    splitId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutSplit' },
    splitDay: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    },
    splitDayTitle: { type: String, trim: true },
    splitExerciseIndex: { type: Number, min: 0 },
    sessionExerciseIndex: { type: Number, min: 0 },
    weightUnit: { type: String, enum: ['kg', 'lbs'] },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
    customExerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserExercise' },
    exerciseName: {
      type: String,
      required() { return this.recordType !== 'session'; },
    },
    trackingType: { type: String, enum: ['reps', 'duration', 'distance'] },
    sets: [{
      reps: { type: Number, min: 1, max: 1000 },
      plannedMinReps: { type: Number, min: 1 },
      plannedMaxReps: { type: Number, min: 1 },
      weight: { type: Number, min: 0, max: 2204.62 },
      duration: { type: Number }, // for cardio
      durationSeconds: { type: Number },
      distanceMeters: { type: Number },
      notes: { type: String, trim: true },
    }],
    workoutDate: {
      type: Date,
      default() { return this.recordType === 'session' ? undefined : Date.now(); },
      index: true,
    },
    notes: { type: String, trim: true },
    duration: { type: Number }, // total workout duration in minutes
  }
);

workoutLogSchema.index(
  { userId: 1, sessionId: 1 },
  { partialFilterExpression: { sessionId: { $type: 'string' } } }
);
workoutLogSchema.index(
  { userId: 1, sessionId: 1, recordType: 1 },
  { unique: true, partialFilterExpression: { recordType: 'session' } }
);
workoutLogSchema.index(
  { userId: 1, status: 1, recordType: 1 },
  { unique: true, partialFilterExpression: { recordType: 'session', status: 'in_progress' } }
);
workoutLogSchema.index(
  { userId: 1, sessionId: 1, sessionExerciseIndex: 1 },
  { unique: true, partialFilterExpression: { recordType: 'exercise', sessionExerciseIndex: { $type: 'number' } } }
);
workoutLogSchema.index({ userId: 1, recordType: 1, startedAt: -1 });

export const WorkoutLog = mongoose.model('WorkoutLog', workoutLogSchema);

const skippedExerciseStatusSchema = new mongoose.Schema(
  {
    exerciseIndex: { type: Number, min: 0, required: true },
    name: { type: String, trim: true, required: true },
  },
  { _id: false }
);

const workoutDayStatusSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dateKey: { type: String, required: true },
    timeZone: { type: String, required: true },
    splitId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutSplit', required: true },
    splitName: { type: String, required: true, trim: true },
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true,
    },
    skippedExercises: { type: [skippedExerciseStatusSchema], default: [] },
    status: { type: String, enum: ['skipped', 'partial'], default: 'skipped', required: true },
  },
  { timestamps: true }
);

workoutDayStatusSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

export const WorkoutDayStatus = mongoose.model('WorkoutDayStatus', workoutDayStatusSchema);

// Body metrics
const bodyMetricPhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    size: { type: Number, min: 1, max: 5 * 1024 * 1024, required: true },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false }
);

const bodyMetricSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, default: Date.now, index: true },
    weight: { type: Number, min: 10, max: 500 },
    chest: { type: Number },
    waist: { type: Number },
    hips: { type: Number },
    arms: { type: Number },
    legs: { type: Number },
    notes: { type: String, trim: true },
    photo: { type: bodyMetricPhotoSchema, select: false },
  }
);

export const BodyMetric = mongoose.model('BodyMetric', bodyMetricSchema);