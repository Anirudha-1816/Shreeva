import { Habit } from '../models/habit.model.js';
import { HabitLog } from '../models/habitLog.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { checkAchievements } from '../../gamification/services/achievementService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const getHabitConfigurationError = (habit) => {
  if (habit.frequency === 'x_times_week') {
    const target = Number(habit.target || 1);
    if (!Number.isInteger(target) || target < 1 || target > 7) {
      return 'Weekly target must be between 1 and 7.';
    }
  }

  if (habit.frequency === 'specific_days') {
    const days = habit.specificDays || [];
    if (days.length === 0) return 'Select at least one day for this habit.';
    if (new Set(days).size !== days.length) return 'Choose each weekday only once.';
    if (days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
      return 'Choose valid weekdays for this habit.';
    }
  }

  return null;
};

export const getHabitLogScheduleError = (habit, date, completedDaysThisWeek = 0) => {
  if (habit.frequency === 'specific_days' && !habit.specificDays?.includes(date.getUTCDay())) {
    return 'This habit is not scheduled for today.';
  }

  if (
    habit.frequency === 'x_times_week'
    && completedDaysThisWeek >= Number(habit.target || 1)
  ) {
    return "You've already reached this habit's weekly target.";
  }

  return null;
};

export const createHabit = async (userId, data) => {
  const scheduleError = getHabitConfigurationError(data);
  if (scheduleError) throw new ApiError(400, scheduleError);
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

  const configurationError = getHabitConfigurationError(habit);
  if (configurationError) throw new ApiError(400, configurationError);

  let completedDaysThisWeek = 0;
  if (habit.frequency === 'x_times_week') {
    const weekStart = new Date(today);
    weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);
    completedDaysThisWeek = await HabitLog.countDocuments({
      userId,
      habitId,
      date: { $gte: weekStart, $lt: weekEnd },
    });
  }

  const scheduleError = getHabitLogScheduleError(habit, today, completedDaysThisWeek);
  if (scheduleError) throw new ApiError(400, scheduleError);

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
  const existingHabit = await Habit.findOne({ userId, _id: habitId });
  if (!existingHabit) throw new ApiError(404, 'Habit not found');
  const scheduleError = getHabitConfigurationError({
    ...existingHabit.toObject(),
    ...data,
  });
  if (scheduleError) throw new ApiError(400, scheduleError);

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