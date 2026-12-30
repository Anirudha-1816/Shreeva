import mongoose from 'mongoose';

const userSettingsSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    enabledModules: [{
      moduleKey: { type: String, required: true }, // e.g., 'tasks', 'fitness', 'finance'
      enabled: { type: Boolean, default: true },
    }],
    units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    timezone: { type: String, default: 'UTC' },
    reminderTimes: {
      tasks: [{ type: String }], // e.g., ['09:00', '14:00']
      habits: [{ type: String }],
      water: [{ type: String }],
      dailyReview: [{ type: String }],
    },
    leaderboardVisibility: { type: Boolean, default: false },
    nutritionTargets: { type: mongoose.Schema.Types.Mixed },
    displayName: { type: String },
    xpNotificationsEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const UserSettings = mongoose.model('UserSettings', userSettingsSchema);
