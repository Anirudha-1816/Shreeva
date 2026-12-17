export const streakConfig = {
  FREEZE_ALLOWED: true,
  FREEZE_PER_WEEK: true,
  STREAK_MILESTONES: [7, 30, 100, 365],
  MISSED_DAY_PENALTY: true,
};

export const defaultHabitDefaults = {
  FREQUENCY: {
    DAILY: 'daily',
    X_TIMES_WEEK: 'x_times_week',
    SPECIFIC_DAYS: 'specific_days'
  }
};