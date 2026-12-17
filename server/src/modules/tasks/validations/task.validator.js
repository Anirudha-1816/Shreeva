import { z } from 'zod';
import { dateInputSchema, objectIdSchema } from '../../../utils/requestSchemas.js';

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required'),
  notes: z.string().optional(),
  dueDate: dateInputSchema.optional(),
  dueTime: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(z.object({
    title: z.string().min(1, 'Subtask title is required'),
    completed: z.boolean().optional(),
  })).optional(),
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
  notes: z.string().optional().nullable(),
  dueDate: dateInputSchema.optional().nullable(),
  dueTime: z.string().optional().nullable(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  status: z.enum(['todo', 'in_progress']).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(z.object({
    title: z.string().min(1, 'Subtask title is required'),
    completed: z.boolean().optional(),
  })).optional(),
  recurring: z.object({
    enabled: z.boolean().optional(),
    frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
    until: dateInputSchema.optional(),
  }).optional().nullable(),
  goalId: objectIdSchema.optional().nullable(),
  projectId: z.string().optional().nullable(),
});