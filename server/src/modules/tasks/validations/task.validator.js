import { z } from 'zod';
import { dateInputSchema, objectIdSchema } from '../../../utils/requestSchemas.js';

const timeInputSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use HH:mm format');

const subtaskInputSchema = z.object({
  title: z.string().trim().min(1, 'Subtask title is required'),
  description: z.string().optional(),
  dueDate: dateInputSchema.optional(),
  dueTime: timeInputSchema.optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required'),
  taskType: z.enum(['normal', 'complex']).optional(),
  notes: z.string().optional(),
  dueDate: dateInputSchema.optional(),
  dueTime: timeInputSchema.optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(subtaskInputSchema).optional(),
  recurring: z.object({
    enabled: z.boolean().optional(),
    frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
    until: dateInputSchema.optional(),
  }).optional(),
  goalId: objectIdSchema.optional(),
  projectId: z.string().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  taskType: z.never().optional(),
  notes: z.string().optional().nullable(),
  dueDate: dateInputSchema.optional().nullable(),
  dueTime: timeInputSchema.optional().nullable(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  status: z.enum(['todo', 'in_progress']).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.never().optional(),
  recurring: z.object({
    enabled: z.boolean().optional(),
    frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
    until: dateInputSchema.optional(),
  }).optional().nullable(),
  goalId: objectIdSchema.optional().nullable(),
  projectId: z.string().optional().nullable(),
});

export const createSubtaskSchema = subtaskInputSchema;

export const updateSubtaskSchema = z.object({
  title: z.string().trim().min(1, 'Subtask title is required').optional(),
  description: z.string().optional().nullable(),
  dueDate: dateInputSchema.optional().nullable(),
  dueTime: timeInputSchema.optional().nullable(),
  completed: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, 'At least one subtask field is required');