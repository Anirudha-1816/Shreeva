import mongoose from 'mongoose';

// Exercise library (seeded with defaults)
const exerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    muscleGroup: { type: String, enum: ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio', 'full_body'], required: true },
    equipment: { type: String, enum: ['barbell', 'dumbbell', 'kettlebell', 'bodyweight', 'machine', 'resistance_band', 'none'], default: 'bodyweight' },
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
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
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

// Workout log
const workoutLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: String, trim: true },
    splitId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutSplit' },
    splitDay: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    },
    splitDayTitle: { type: String, trim: true },
    splitExerciseIndex: { type: Number, min: 0 },
    weightUnit: { type: String, enum: ['kg', 'lbs'] },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
    exerciseName: { type: String, required: true },
    sets: [{
      reps: { type: Number, required: true },
      plannedMinReps: { type: Number, min: 1 },
      plannedMaxReps: { type: Number, min: 1 },
      weight: { type: Number },
      duration: { type: Number }, // for cardio
      notes: { type: String, trim: true },
    }],
    workoutDate: { type: Date, default: Date.now, index: true },
    notes: { type: String, trim: true },
    duration: { type: Number }, // total workout duration in minutes
  }
);

workoutLogSchema.index(
  { userId: 1, sessionId: 1 },
  { partialFilterExpression: { sessionId: { $type: 'string' } } }
);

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
  }
);

export const BodyMetric = mongoose.model('BodyMetric', bodyMetricSchema);