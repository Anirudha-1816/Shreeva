import { z } from 'zod';
import { objectIdSchema } from '../../../utils/requestSchemas.js';

const timeZoneSchema = z.string().trim().min(1).max(100).refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Enter a valid time zone');

const timeInputSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use HH:mm format');

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date');

const blocksSchema = z.array(z.object({
  title: z.string().trim().min(1).max(80),
  startTime: timeInputSchema,
  endTime: timeInputSchema,
})).min(1).max(24).refine((blocks) => {
  const ordered = [...blocks].sort((first, second) => first.startTime.localeCompare(second.startTime));
  return ordered.every((block, index) => (
    block.startTime < block.endTime
    && (index === 0 || ordered[index - 1].endTime <= block.startTime)
  ));
}, 'Time blocks must have a valid duration and cannot overlap');

export const createDayPlanTemplateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  blocks: blocksSchema,
});

export const updateDayPlanTemplateSchema = createDayPlanTemplateSchema;

export const createDayPlanSchema = z.object({
  dateKey: dateKeySchema,
  timeZone: timeZoneSchema,
  templateId: objectIdSchema,
});

export const assignDayPlanTaskSchema = z.object({
  taskId: objectIdSchema.nullable(),
});
