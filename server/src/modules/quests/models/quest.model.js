import mongoose from 'mongoose';

const questSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questKey: { type: String, required: true }, // e.g., 'LOG_3_HABITS'
    title: { type: String, required: true },
    description: { type: String },
    xpReward: { type: Number, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    // Reference to what completed it (e.g., habit log id, task completion id)
    referenceId: { type: String },
    // Start and end dates for time-limited quests
    startsAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 86400000) }, // 24 hours
  },
  { timestamps: true }
);

questSchema.index({ userId: 1, questKey: 1 });

export const Quest = mongoose.model('Quest', questSchema);
