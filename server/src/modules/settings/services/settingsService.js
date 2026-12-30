import mongoose from 'mongoose';
import { User } from '../../auth/models/user.model.js';
import { RefreshToken } from '../../auth/models/refreshToken.model.js';
import { UserSettings } from '../models/userSettings.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { Habit } from '../../habits/models/habit.model.js';
import { HabitLog } from '../../habits/models/habitLog.model.js';
import { Transaction } from '../../finance/models/transaction.model.js';
import { Category } from '../../finance/models/category.model.js';
import { Budget } from '../../finance/models/budget.model.js';
import { SavingsGoal } from '../../finance/models/savingsGoal.model.js';
import { RecurringRule } from '../../finance/models/recurringRule.model.js';
import { SmokingProfile, SmokingLog, CravingLog } from '../../smoking/models/smoking.model.js';
import { Meal, WaterLog } from '../../food/models/meal.model.js';
import { SleepLog } from '../../sleep/models/sleep.model.js';
import { JournalEntry } from '../../journal/models/journal.model.js';
import { Note } from '../../notes/models/note.model.js';
import { Goal } from '../../goals/models/goal.model.js';
import {
  UserExercise,
  WorkoutPlan,
  WorkoutSplit,
  WorkoutLog,
  WorkoutDayStatus,
  BodyMetric,
} from '../../fitness/models/exercise.model.js';
import { DailyReview, WeeklyReview } from '../../reviews/models/review.model.js';
import { Quest } from '../../quests/models/quest.model.js';
import { XpEvent } from '../../gamification/models/xpEvent.model.js';
import { UserXp } from '../../gamification/models/userXp.model.js';
import { UserAchievement } from '../../gamification/models/userAchievement.model.js';
import { DayPlan, DayPlanTemplate } from '../../dayPlanning/models/dayPlan.model.js';
import { deleteUserPushData } from '../../pushReminders/services/pushReminderService.js';
import { deleteBodyMetricPhotosForUser } from '../../fitness/services/bodyMetricPhotoService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';

const USER_DATA_MODELS = {
  settings: UserSettings,
  tasks: Task,
  habits: Habit,
  habitLogs: HabitLog,
  transactions: Transaction,
  categories: Category,
  budgets: Budget,
  savingsGoals: SavingsGoal,
  recurringRules: RecurringRule,
  smokingProfiles: SmokingProfile,
  smokingLogs: SmokingLog,
  cravingLogs: CravingLog,
  meals: Meal,
  waterLogs: WaterLog,
  sleepLogs: SleepLog,
  journalEntries: JournalEntry,
  notes: Note,
  goals: Goal,
  customExercises: UserExercise,
  workoutPlans: WorkoutPlan,
  workoutSplits: WorkoutSplit,
  workouts: WorkoutLog,
  workoutDayStatuses: WorkoutDayStatus,
  bodyMetrics: BodyMetric,
  dailyReviews: DailyReview,
  weeklyReviews: WeeklyReview,
  quests: Quest,
  xpEvents: XpEvent,
  xp: UserXp,
  achievements: UserAchievement,
  dayPlans: DayPlan,
  dayPlanTemplates: DayPlanTemplate,
};

// Get user settings
export const getSettings = async (userId) => {
  let settings = await UserSettings.findOne({ userId });
  if (!settings) {
    const user = await User.findById(userId).select('units timezone');
    // Create default settings
    settings = await UserSettings.create({
      userId,
      enabledModules: [
        { moduleKey: 'tasks', enabled: true },
        { moduleKey: 'habits', enabled: true },
        { moduleKey: 'finance', enabled: true },
        { moduleKey: 'smoking', enabled: true },
        { moduleKey: 'food', enabled: true },
        { moduleKey: 'fitness', enabled: true },
        { moduleKey: 'sleep', enabled: true },
        { moduleKey: 'journal', enabled: true },
        { moduleKey: 'notes', enabled: true },
        { moduleKey: 'goals', enabled: true },
        { moduleKey: 'dayPlanning', enabled: true },
      ],
      units: user?.units || 'metric',
      timezone: user?.timezone || 'UTC',
      reminderTimes: {
        tasks: [],
        habits: [],
        water: [],
        dailyReview: ['22:00'],
      },
      leaderboardVisibility: false,
      xpNotificationsEnabled: true,
    });
  }
  return settings;
};

// Update user settings
export const updateSettings = async (userId, data) => {
  const settings = await UserSettings.findOneAndUpdate(
    { userId },
    withoutUserId(data),
    { returnDocument: 'after', upsert: true, runValidators: true }
  );
  return settings;
};

// Toggle module visibility
export const toggleModule = async (userId, moduleKey, enabled) => {
  const settings = await UserSettings.findOne({ userId });
  if (!settings) throw new ApiError(404, 'Settings not found');

  const module = settings.enabledModules.find(m => m.moduleKey === moduleKey);
  if (module) {
    module.enabled = enabled;
  } else {
    settings.enabledModules.push({ moduleKey, enabled });
  }

  return settings.save();
};

// Export all user data
export const exportData = async (userId) => {
  const user = await User.findById(userId).select('-password').lean();
  if (!user) throw new ApiError(404, 'User not found');

  const entries = await Promise.all(
    Object.entries(USER_DATA_MODELS).map(async ([key, model]) => [
      key,
      await model.find({ userId }).lean(),
    ])
  );

  return {
    exportedAt: new Date().toISOString(),
    user,
    data: Object.fromEntries(entries),
  };
};

// Delete account (remove all user data)
export const deleteAccount = async (userId) => {
  await deleteBodyMetricPhotosForUser(userId);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const model of Object.values(USER_DATA_MODELS)) {
        await model.deleteMany({ userId }, { session });
      }
      await deleteUserPushData(userId, session);
      await RefreshToken.deleteMany({ userId }, { session });
      const userDeletion = await User.deleteOne({ _id: userId }, { session });
      if (!userDeletion.deletedCount) throw new ApiError(404, 'User not found');
    });
  } finally {
    await session.endSession();
  }
};