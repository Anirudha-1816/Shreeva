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
  xpEarned: z.number().min(0).optional(),
};

export const dailyReviewSchema = z.object(dailyReviewFields);
export const updateDailyReviewSchema = dailyReviewSchema;
export const weeklyReviewSchema = z.object(weeklyReviewFields);
export const updateWeeklyReviewSchema = weeklyReviewSchema;
