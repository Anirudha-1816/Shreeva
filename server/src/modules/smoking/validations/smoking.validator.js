import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

const profileOptionsSchema = z.object({
  baselineCigarettesPerDay: z.coerce.number().min(0).optional(),
  dailyTarget: z.coerce.number().min(0).optional(),
  packPrice: z.coerce.number().min(0).optional(),
  cigarettesPerPack: z.coerce.number().positive().optional(),
  quitDate: dateInputSchema.optional(),
});

export const initProfileSchema = z.object({
  mode: z.enum(['reduce', 'quit']),
  options: profileOptionsSchema.optional(),
});

export const cigaretteLogSchema = z.object({
  count: z.coerce.number().int().positive().optional(),
  time: dateInputSchema.optional(),
  trigger: z.enum(['stress', 'boredom', 'social', 'after_meal', 'other']).optional(),
});

export const cravingLogSchema = z.object({
  time: dateInputSchema.optional(),
  notes: z.string().optional(),
  resisted: z.boolean(),
});

export const updateProfileSchema = profileOptionsSchema.partial().extend({
  mode: z.enum(['reduce', 'quit']).optional(),
});
