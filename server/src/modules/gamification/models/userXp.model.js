import mongoose from 'mongoose';

const userXpSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true, unique: true },
    totalXp: { type: Number, default: 0, index: true },
    level: { type: Number, default: 0, index: true },
    streak: { type: Number, default: 0 },
    streakFreezeRemaining: { type: Number, default: 1 },
    lastActiveDate: { type: Date, default: Date.now },
    // Leaderboard tracking
    weeklyXp: { type: Number, default: 0 },
    monthlyXp: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const UserXp = mongoose.model('UserXp', userXpSchema);
