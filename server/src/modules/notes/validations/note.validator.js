import { z } from 'zod';
import { dateInputSchema } from '../../../utils/requestSchemas.js';

const noteFields = {
  title: z.string().trim().max(200).optional(),
  body: z.string().min(1, 'Note content is required'),
  tags: z.array(z.string().trim().min(1)).optional(),
  pinned: z.boolean().optional(),
  color: z.string().optional(),
  isArchived: z.boolean().optional(),
  reminder: dateInputSchema.nullable().optional(),
};

export const createNoteSchema = z.object(noteFields);
export const updateNoteSchema = z.object({
  ...noteFields,
  body: noteFields.body.optional(),
});
