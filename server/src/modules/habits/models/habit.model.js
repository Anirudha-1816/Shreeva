import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    type: { type: String, enum: ['build', 'quit'], default: 'build' }, // build = do it, quit = don't do it
    target: { type: Number, default: 1 }, // e.g., 1 time per day
    frequency: { type: String, enum: ['daily', 'x_times_week', 'specific_days'], default: 'daily' },
    daysPerWeek: { type: Number, default: 7 }, // for x_times_week
    specificDays: [{ type: Number, min: 0, max: 6 }], // 0 = Sunday, 6 = Saturday
    reminderEnabled: { type: Boolean, default: false },
    reminderTime: { type: String }, // e.g., "09:00"
    streak: { type: Number, default: 0 },
    streakFreezeRemaining: { type: Number, default: 1 },
    lastCompletedDate: { type: Date },
    // For quit habits
    quitDate: { type: Date },
    isQuitHabit: { type: Boolean, default: false },
  },
  { timestamps: true }
);

habitSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Habit = mongoose.model('Habit', habitSchema);