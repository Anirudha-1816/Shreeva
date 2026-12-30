import { z } from 'zod';

const moduleSettingSchema = z.object({
  moduleKey: z.string().trim().min(1).max(64),
  enabled: z.boolean(),
});

export const updateSettingsSchema = z.object({
  enabledModules: z.array(moduleSettingSchema).optional(),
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
  nutritionTargets: z.object(Object.fromEntries([
    'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'saturatedFat',
    'cholesterol', 'sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'zinc',
    'phosphorus', 'vitaminA', 'vitaminC', 'vitaminD', 'vitaminE', 'vitaminK',
    'vitaminB1', 'vitaminB2', 'vitaminB3', 'vitaminB6', 'vitaminB12', 'folate',
  ].map((key) => [key, z.coerce.number().finite().min(0).max(100000).optional()]))).optional(),
});

export const toggleModuleSchema = z.object({
  enabled: z.boolean(),
});
