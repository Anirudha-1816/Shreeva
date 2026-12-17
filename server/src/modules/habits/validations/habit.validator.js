import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

export const createHabitSchema = z.object({
  name: z.string().min(1, 'Habit name is required'),
  description: z.string().optional(),
  type: z.enum(['build', 'quit']).default('build'),
  target: z.number().min(1).default(1),
  frequency: z.enum(['daily', 'x_times_week', 'specific_days']).default('daily'),
  daysPerWeek: z.number().min(1).max(7).optional(),
  specificDays: z.array(z.number().min(0).max(6)).optional(),
  reminderEnabled: z.boolean().optional(),
  reminderTime: z.string().optional(),
  quitDate: dateInputSchema.optional(),
});

export const logHabitSchema = z.object({
  date: dateInputSchema.optional(),
  notes: z.string().optional(),
});

export const updateHabitSchema = createHabitSchema.partial();

// Craving log validator for smoking module
export const logCravingSchema = z.object({
  time: dateInputSchema.optional(),
  notes: z.string().optional(),
});