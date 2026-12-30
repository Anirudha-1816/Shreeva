import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date');

export const foodSearchSchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export const fdcIdSchema = z.string().regex(/^\d{1,12}$/).refine((value) => Number(value) > 0, 'Invalid food ID');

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

export const usdaMealSchema = z.object({
  fdcId: z.coerce.number().int().positive(),
  quantityGrams: z.coerce.number().finite().min(1).max(5000),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  loggedAt: dateInputSchema.optional(),
  requestId: z.string().uuid().optional(),
});

export const mealUpdateSchema = z.object({
  quantityGrams: z.coerce.number().finite().min(1).max(5000).optional(),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  calories: z.coerce.number().finite().min(0).max(100000).optional(),
  protein: z.coerce.number().finite().min(0).max(10000).optional(),
  carbs: z.coerce.number().finite().min(0).max(10000).optional(),
  fat: z.coerce.number().finite().min(0).max(10000).optional(),
}).refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const nutritionDayQuerySchema = z.object({
  date: dateKeySchema,
});

export const waterLogSchema = z.object({
  amount: z.coerce.number().positive(),
});
