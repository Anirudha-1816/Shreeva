import mongoose from 'mongoose';

const habitLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    habitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true, index: true },
    date: { type: Date, required: true, index: true },
    notes: { type: String, trim: true },
    // For tracking XP
    xpAwarded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Ensure user can only log once per habit per day
habitLogSchema.index({ userId: 1, habitId: 1, date: 1 }, { unique: true });

export const HabitLog = mongoose.model('HabitLog', habitLogSchema);