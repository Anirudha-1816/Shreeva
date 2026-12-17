import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const dateInputSchema = z.union([
  z.iso.date(),
  z.iso.datetime({ offset: true }),
]).transform((value) => new Date(value));
