import mongoose from 'mongoose';

// Daily review
const dailyReviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true, index: true },
    mood: { type: Number, min: 1, max: 5 },
    win: { type: String, trim: true },
    lesson: { type: String, trim: true },
    tomorrowFocus: { type: String, trim: true },
  },
  { timestamps: true }
);

dailyReviewSchema.index({ userId: 1, date: 1 }, { unique: true });
export const DailyReview = mongoose.model('DailyReview', dailyReviewSchema);

// Weekly review
const weeklyReviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    weekStart: { type: Date, required: true },
    summary: { type: String, trim: true },
    reflection: { type: String, trim: true },
    nextWeekFocus: { type: String, trim: true },
    xpEarned: { type: Number, default: 0 },
  },
  { timestamps: true }
);

weeklyReviewSchema.index({ userId: 1, weekStart: 1 }, { unique: true });
export const WeeklyReview = mongoose.model('WeeklyReview', weeklyReviewSchema);