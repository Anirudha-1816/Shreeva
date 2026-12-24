import { z } from 'zod';
import { dateInputSchema, objectIdSchema } from '../../../utils/requestSchemas.js';

const milestoneSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
  targetDate: dateInputSchema.optional().nullable(),
});

const goalFields = {
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
  category: z.enum(['health', 'career', 'finance', 'learning', 'relationships', 'personal']),
  type: z.enum(['short', 'long']),
  targetDate: dateInputSchema.optional().nullable(),
  progress: z.number().min(0).max(100).optional(),
  status: z.enum(['active', 'achieved', 'paused']).optional(),
  milestones: z.array(milestoneSchema).optional(),
  taskIds: z.array(objectIdSchema).optional(),
};

export const createGoalSchema = z.object(goalFields);
export const updateGoalSchema = z.object({
  ...goalFields,
  title: goalFields.title.optional(),
  category: goalFields.category.optional(),
  type: goalFields.type.optional(),
});

export const createMilestoneSchema = milestoneSchema;
