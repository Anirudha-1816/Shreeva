import { z } from 'zod';
import { dateInputSchema, objectIdSchema } from '../../../utils/requestSchemas.js';

const optionalCategoryId = z.union([objectIdSchema, z.literal('')])
  .optional()
  .transform((value) => value || undefined);

export const createTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.number().positive(),
  category: optionalCategoryId,
  note: z.string().trim().max(500).optional(),
  paymentMethod: z.enum(['cash', 'card', 'bank_transfer', 'upi', 'other']).optional(),
  date: dateInputSchema.optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(['income', 'expense']),
  icon: z.string().optional(),
  color: z.string().optional(),
});

export const createBudgetSchema = z.object({
  categoryId: objectIdSchema,
  amount: z.number().positive(),
  period: z.enum(['weekly', 'monthly', 'yearly']).optional(),
  periodStart: dateInputSchema.optional(),
  warningThreshold: z.number().min(0).max(1).optional(),
});

export const createSavingsGoalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  targetAmount: z.number().positive(),
  currentAmount: z.number().min(0).optional(),
  targetDate: dateInputSchema.optional().nullable(),
  color: z.string().optional(),
});

export const addToSavingsSchema = z.object({
  amount: z.number().positive(),
});
