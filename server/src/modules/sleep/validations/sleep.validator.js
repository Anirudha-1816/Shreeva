import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

export const sleepLogSchema = z.object({
  bedtime: dateInputSchema,
  wakeTime: dateInputSchema,
  quality: z.coerce.number().int().min(1).max(5).optional(),
  notes: z.string().trim().optional(),
}).refine((value) => value.wakeTime > value.bedtime, {
  path: ['wakeTime'],
  message: 'Wake time must be after bedtime',
});
