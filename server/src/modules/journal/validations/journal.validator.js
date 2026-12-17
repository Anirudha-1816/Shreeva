import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

const journalFields = {
  title: z.string().trim().max(200).optional(),
  body: z.string().trim().min(1, 'Journal content is required'),
  mood: z.number().int().min(1).max(5).optional(),
  moodLabel: z.enum(['Terrible', 'Bad', 'Neutral', 'Good', 'Great']).optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  date: dateInputSchema.optional(),
};

export const createJournalEntrySchema = z.object(journalFields);
export const updateJournalEntrySchema = z.object({
  ...journalFields,
  body: journalFields.body.optional(),
});
