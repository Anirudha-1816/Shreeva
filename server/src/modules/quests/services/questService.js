import { Quest } from '../models/quest.model.js';
import { UserSettings } from '../../settings/models/userSettings.model.js';
import { Habit } from '../../habits/models/habit.model.js';
import { HabitLog } from '../../habits/models/habitLog.model.js';
import { WorkoutLog } from '../../fitness/models/exercise.model.js';
import { Meal, WaterLog } from '../../food/models/meal.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { normalizeLegacyTasks } from '../../tasks/services/taskService.js';
import { JournalEntry } from '../../journal/models/journal.model.js';
import { SleepLog } from '../../sleep/models/sleep.model.js';
import { Transaction } from '../../finance/models/transaction.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { checkAchievements } from '../../gamification/services/achievementService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { getZonedDateRange } from '../../../utils/date.js';

// Quest definitions by module
const QUEST_TEMPLATES = {
  habits: [
    { questKey: 'LOG_3_HABITS', title: 'Log 3 Habits', description: 'Complete at least 3 habits today', xpReward: 25 },
    { questKey: 'ALL_HABITS_TODAY', title: 'All Habits Complete', description: 'Complete all your daily habits', xpReward: 30 },
  ],
  fitness: [
    { questKey: 'COMPLETE_WORKOUT', title: 'Complete a Workout', description: 'Finish your planned workout', xpReward: 30 },
  ],
  food: [
    { questKey: 'LOG_MEALS', title: 'Log Your Meals', description: 'Log breakfast, lunch, and dinner', xpReward: 20 },
    { questKey: 'DAILY_WATER', title: 'Daily Hydration', description: 'Hit your daily water goal', xpReward: 20 },
  ],
  tasks: [
    { questKey: 'FINISH_2_TASKS', title: 'Task Finisher', description: 'Complete 2 tasks', xpReward: 25 },
    { questKey: 'HIGH_PRIORITY_TASK', title: 'Priority Finish', description: 'Complete a high-priority task', xpReward: 20 },
  ],
  other: [
    { questKey: 'WRITE_DIARY', title: 'Daily Reflection', description: 'Write a diary entry', xpReward: 20 },
    { questKey: 'LOG_SLEEP', title: 'Rest Well', description: 'Log your sleep', xpReward: 15 },
    { questKey: 'LOG_EXPENSE', title: 'Money Tracker', description: 'Log an expense today', xpReward: 10 },
  ],
};

export const getTodaysQuests = async (userId, enabledModules = [], timeZone = null) => {
  await normalizeLegacyTasks(userId);
  let settings = null;
  if (enabledModules.length === 0) {
    settings = await UserSettings.findOne({ userId }).lean();
    enabledModules = settings
      ? settings.enabledModules.filter((module) => module.enabled).map((module) => module.moduleKey)
      : ['tasks', 'habits', 'finance', 'food', 'fitness', 'sleep', 'journal'];
  }

  const now = new Date();
  const dateRange = getZonedDateRange('7d', timeZone || settings?.timezone || 'UTC', now);
  await Quest.deleteMany({ userId, expiresAt: { $lt: now } });

  // Check if we already have quests for today
  const existingCount = await Quest.countDocuments({
    userId,
    startsAt: { $gte: dateRange.todayStart, $lt: dateRange.todayEnd },
  });

  if (existingCount > 0) {
    return Quest.find({
      userId,
      startsAt: { $gte: dateRange.todayStart, $lt: dateRange.todayEnd },
      expiresAt: { $gte: now },
    }).sort({ createdAt: 1 });
  }

  // Generate new quests based on enabled modules
  const questsToCreate = [];
  const selectedKeys = new Set();

  // Always include at least one task quest
  if (enabledModules.includes('tasks')) {
    questsToCreate.push({ userId, ...QUEST_TEMPLATES.tasks[0] });
    selectedKeys.add(QUEST_TEMPLATES.tasks[0].questKey);
  }

  // Add quests based on enabled modules
  for (const module of enabledModules) {
    const templates = QUEST_TEMPLATES[module];
    if (templates && templates.length > 0) {
      const template = templates[Math.floor(Math.random() * templates.length)];
      if (!selectedKeys.has(template.questKey)) {
        questsToCreate.push({ userId, ...template });
        selectedKeys.add(template.questKey);
      }
    }
  }

  // Fill remaining slots with random quests
  const allTemplates = [...(QUEST_TEMPLATES.habits || []), ...(QUEST_TEMPLATES.other || [])];
  while (questsToCreate.length < 3 && allTemplates.length > 0) {
    const template = allTemplates[Math.floor(Math.random() * allTemplates.length)];
    if (!selectedKeys.has(template.questKey)) {
      questsToCreate.push({ userId, ...template });
      selectedKeys.add(template.questKey);
    } else {
      break;
    }
  }

  await Quest.insertMany(questsToCreate);
  return Quest.find({ userId, expiresAt: { $gte: new Date() } }).sort({ createdAt: 1 });
};

export const completeQuest = async (userId, questKey) => {
  await normalizeLegacyTasks(userId);
  const now = new Date();
  const settings = await UserSettings.findOne({ userId }).select('timezone').lean();
  const dateRange = getZonedDateRange('7d', settings?.timezone || 'UTC', now);
  const todayRange = { $gte: dateRange.todayStart, $lt: dateRange.todayEnd };

  const quest = await Quest.findOne({
    userId,
    questKey,
    completed: false,
    startsAt: { $gte: dateRange.todayStart, $lt: dateRange.todayEnd },
    expiresAt: { $gt: now },
  });
  if (!quest) throw new ApiError(404, 'Active quest not found');

  let completed = false;
  switch (questKey) {
    case 'LOG_3_HABITS':
      completed = await HabitLog.countDocuments({ userId, date: todayRange }) >= 3;
      break;
    case 'ALL_HABITS_TODAY': {
      const [total, logged] = await Promise.all([
        Habit.countDocuments({ userId }),
        HabitLog.countDocuments({ userId, date: todayRange }),
      ]);
      completed = total > 0 && logged >= total;
      break;
    }
    case 'COMPLETE_WORKOUT':
      completed = Boolean(await WorkoutLog.exists({ userId, workoutDate: todayRange }));
      break;
    case 'LOG_MEALS': {
      const mealTypes = await Meal.distinct('mealType', {
        userId,
        loggedAt: todayRange,
        mealType: { $in: ['breakfast', 'lunch', 'dinner'] },
      });
      completed = mealTypes.length === 3;
      break;
    }
    case 'DAILY_WATER': {
      const water = await WaterLog.aggregate([
        { $match: { userId, loggedAt: todayRange } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      completed = (water[0]?.total || 0) >= 2000;
      break;
    }
    case 'FINISH_2_TASKS':
      completed = await Task.countDocuments({
        userId,
        status: 'done',
        completedAt: todayRange,
      }) >= 2;
      break;
    case 'HIGH_PRIORITY_TASK':
      completed = Boolean(await Task.exists({
        userId,
        status: 'done',
        priority: 'high',
        completedAt: todayRange,
      }));
      break;
    case 'WRITE_DIARY':
      completed = Boolean(await JournalEntry.exists({ userId, date: todayRange }));
      break;
    case 'LOG_SLEEP':
      completed = Boolean(await SleepLog.exists({ userId, loggedAt: todayRange }));
      break;
    case 'LOG_EXPENSE':
      completed = Boolean(await Transaction.exists({
        userId,
        type: 'expense',
        date: todayRange,
      }));
      break;
    default:
      throw new ApiError(400, 'Unsupported quest');
  }

  if (!completed) throw new ApiError(409, 'Quest requirements are not met');

  const completedQuest = await Quest.findOneAndUpdate(
    { _id: quest._id, userId, completed: false, expiresAt: { $gt: now } },
    { $set: { completed: true, completedAt: now } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!completedQuest) throw new ApiError(409, 'Quest has already been completed');

  await recordXp(
    userId,
    'COMPLETE_DAILY_QUEST',
    completedQuest.xpReward,
    `quest-${completedQuest._id}`
  );
  await checkAchievements(
    userId,
    'COMPLETE_DAILY_QUEST',
    `quest-${completedQuest._id}`
  );

  return completedQuest;
};

export const getWeeklyChallenge = async (userId) => {
  // For now, a simple challenge that changes based on user activity
  // In production, this could be more sophisticated
  const challenges = [
    { key: 'CONSISTENT_HABITS', title: 'Habit Consistency', description: 'Log at least 5 habits this week', xpReward: 50 },
    { key: 'WORKOUT_WEEK', title: 'Weekly Fitness', description: 'Complete 3 workouts this week', xpReward: 60 },
    { key: 'BUDGET_WEEK', title: 'Budget Master', description: 'Stay within 2 budget categories this week', xpReward: 50 },
    { key: 'DIARY_WEEK', title: 'Weekly Reflection', description: 'Write 7 diary entries', xpReward: 70 },
  ];

  const challenge = challenges[Math.floor(Math.random() * challenges.length)];
  return {
    userId,
    ...challenge,
    type: 'weekly',
    expiresAt: new Date(Date.now() + 7 * 86400000),
  };
};