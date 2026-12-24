import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

const dailyReviewFields = {
  date: dateInputSchema.optional(),
  mood: z.number().int().min(1).max(5).optional(),
  win: z.string().trim().optional(),
  lesson: z.string().trim().optional(),
  tomorrowFocus: z.string().trim().optional(),
};

const weeklyReviewFields = {
  weekStart: dateInputSchema.optional(),
  summary: z.string().trim().optional(),
  reflection: z.string().trim().optional(),
  nextWeekFocus: z.string().trim().optional(),
};

const hasDailyReflection = (review) => (
  review.mood !== undefined
  || Boolean(review.win || review.lesson || review.tomorrowFocus)
);
const hasWeeklyReflection = (review) => (
  Boolean(review.summary || review.reflection || review.nextWeekFocus)
);

export const dailyReviewSchema = z.object(dailyReviewFields).refine(hasDailyReflection, {
  message: 'Add a reflection or select a mood.',
});
export const updateDailyReviewSchema = dailyReviewSchema;
export const weeklyReviewSchema = z.object(weeklyReviewFields).refine(hasWeeklyReflection, {
  message: 'Add at least one reflection.',
});
export const updateWeeklyReviewSchema = weeklyReviewSchema;
