import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

export const mealSchema = z.object({
  name: z.string().trim().min(1).max(120),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  calories: z.coerce.number().min(0).optional(),
  protein: z.coerce.number().min(0).optional(),
  carbs: z.coerce.number().min(0).optional(),
  fat: z.coerce.number().min(0).optional(),
  loggedAt: dateInputSchema.optional(),
  isJunkFood: z.boolean().optional(),
});

export const waterLogSchema = z.object({
  amount: z.coerce.number().positive(),
});
