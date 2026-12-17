import { z } from 'zod';

const moduleSettingSchema = z.object({
  moduleKey: z.string().trim().min(1).max(64),
  enabled: z.boolean(),
});

export const updateSettingsSchema = z.object({
  enabledModules: z.array(moduleSettingSchema).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  units: z.enum(['metric', 'imperial']).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  reminderTimes: z.object({
    tasks: z.array(z.string()).optional(),
    habits: z.array(z.string()).optional(),
    water: z.array(z.string()).optional(),
    dailyReview: z.array(z.string()).optional(),
  }).optional(),
  leaderboardVisibility: z.boolean().optional(),
  displayName: z.string().trim().max(80).optional(),
  xpNotificationsEnabled: z.boolean().optional(),
});

export const toggleModuleSchema = z.object({
  enabled: z.boolean(),
});
