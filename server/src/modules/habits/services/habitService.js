import { Habit } from '../models/habit.model.js';
import { HabitLog } from '../models/habitLog.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { checkAchievements } from '../../gamification/services/achievementService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const createHabit = async (userId, data) => {
  const habit = await Habit.create({ ...data, userId });
  return habit;
};

export const getHabits = async (userId) => {
  const habits = await Habit.find({ userId }).sort({ createdAt: 1 });
  return habits;
};

export const logHabit = async (userId, habitId, data) => {
  const habit = await Habit.findOne({ userId, _id: habitId });
  if (!habit) {
    throw new ApiError(404, 'Habit not found');
  }

  const today = startOfUtcDay(data.date || new Date());
  const tomorrow = startOfNextUtcDay(today);

  const existingLog = await HabitLog.findOne({
    userId,
    habitId,
    date: { $gte: today, $lt: tomorrow },
  });

  if (existingLog) {
    return { log: existingLog, alreadyLogged: true };
  }

  const log = await HabitLog.create({
    userId,
    habitId,
    date: today,
    notes: data.notes,
  });

  // Award XP
  const xpResult = await recordXp(
    userId,
    'LOG_HABIT',
    10,
    `habit-log-${habitId}-${today.toISOString()}`
  );

  await updateStreak(userId, habitId, today);

  const todaysActivities = await getTodaysActivityCount(userId, today);
  const totalHabits = await Habit.countDocuments({ userId });
  if (todaysActivities >= totalHabits && totalHabits > 0) {
    await recordXp(
      userId,
      'ALL_HABITS_BONUS',
      25,
      `all-habits-bonus-${userId}-${today.toISOString()}`
    );
  }

  // Check achievements
  await checkAchievements(userId, 'LOG_HABIT', `habit-log-${habitId}`);

  return { log, xpResult };
};

export const getTodaysActivityCount = async (userId, date = new Date()) => {
  const today = startOfUtcDay(date);
  const tomorrow = startOfNextUtcDay(today);

  const count = await HabitLog.countDocuments({
    userId,
    date: { $gte: today, $lt: tomorrow },
  });

  return count;
};

export const updateStreak = async (userId, habitId, date = new Date()) => {
  const habit = await Habit.findOne({ userId, _id: habitId });
  if (!habit) return;

  const completedDay = startOfUtcDay(date);
  const lastActiveDay = habit.lastCompletedDate ? startOfUtcDay(habit.lastCompletedDate) : null;
  if (lastActiveDay && completedDay <= lastActiveDay) return habit;

  const yesterday = new Date(completedDay);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  habit.streak = lastActiveDay?.getTime() === yesterday.getTime()
    ? (habit.streak || 0) + 1
    : 1;
  if (lastActiveDay && lastActiveDay < yesterday) {
    habit.streakFreezeRemaining = 0;
  }
  habit.lastCompletedDate = completedDay;
  await habit.save();

  await checkAchievements(userId, 'STREAK_MILESTONE', `streak-${habit.streak}`);

  return habit;
};

export const updateHabit = async (userId, habitId, data) => {
  const habit = await Habit.findOneAndUpdate(
    { userId, _id: habitId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!habit) {
    throw new ApiError(404, 'Habit not found');
  }
  return habit;
};

export const deleteHabit = async (userId, habitId) => {
  const habit = await Habit.findOneAndDelete({ userId, _id: habitId });
  if (!habit) {
    throw new ApiError(404, 'Habit not found');
  }
  await HabitLog.deleteMany({ userId, habitId });
  return habit;
};

export const deleteHabitLog = async (userId, habitId, logId) => {
  const log = await HabitLog.findOneAndDelete({ userId, habitId, _id: logId });
  if (!log) {
    throw new ApiError(404, 'Habit log not found');
  }
  return log;
};