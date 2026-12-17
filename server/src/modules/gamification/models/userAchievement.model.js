import mongoose from 'mongoose';

const userAchievementSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    achievementKey: { type: String, required: true, index: true },
    unlockedAt: { type: Date, default: Date.now },
    // Reference to what triggered it (e.g., streak value, goal id)
    referenceId: { type: String },
  },
  { timestamps: true }
);

userAchievementSchema.index({ userId: 1, achievementKey: 1 }, { unique: true });

export const UserAchievement = mongoose.model('UserAchievement', userAchievementSchema);
