import { DailyReview, WeeklyReview } from '../models/review.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { startOfUtcDay } from '../../../utils/date.js';

export const createDailyReview = async (userId, data) => {
  const today = startOfUtcDay();

  const review = await DailyReview.findOneAndUpdate(
    { userId, date: today },
    { ...data, userId, date: today },
    { returnDocument: 'after', upsert: true }
  );

  // Award XP
  await recordXp(
    userId,
    'COMPLETE_DAILY_REVIEW',
    15,
    `daily-review-${userId}-${today.toISOString()}`
  );

  return review;
};

export const getDailyReview = async (userId) => {
  const today = startOfUtcDay();

  const review = await DailyReview.findOne({ userId, date: today });
  return review;
};

export const createWeeklyReview = async (userId, data) => {
  // Calculate week start (Sunday)
  const now = new Date(data.weekStart || new Date());
  const weekStart = startOfUtcDay(now);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());

  const review = await WeeklyReview.findOneAndUpdate(
    { userId, weekStart },
    { ...data, userId, weekStart },
    { returnDocument: 'after', upsert: true }
  );

  // Award XP
  await recordXp(
    userId,
    'COMPLETE_WEEKLY_REVIEW',
    40,
    `weekly-review-${userId}-${weekStart.toISOString()}`
  );

  return review;
};

export const getWeeklySummary = async (userId) => {
  const now = new Date();
  const weekStart = startOfUtcDay(now);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());

  const review = await WeeklyReview.findOne({ userId, weekStart });
  return review;
};

export const updateDailyReview = async (userId, reviewId, data) => {
  const review = await DailyReview.findOneAndUpdate(
    { userId, _id: reviewId },
    data,
    { returnDocument: 'after', runValidators: true }
  );
  if (!review) throw new ApiError(404, 'Daily review not found');
  return review;
};

export const updateWeeklyReview = async (userId, reviewId, data) => {
  const review = await WeeklyReview.findOneAndUpdate(
    { userId, _id: reviewId },
    data,
    { returnDocument: 'after', runValidators: true }
  );
  if (!review) throw new ApiError(404, 'Weekly review not found');
  return review;
};