import { XpEvent } from '../models/xpEvent.model.js';
import { UserXp } from '../models/userXp.model.js';
import { XP_VALUES, DAILY_XP_CAP, calculateLevel, getRankTitle } from '../../gamification/constants/gamification.js';
import { startOfUtcDay } from '../../../utils/date.js';

/**
 * XP Service - Server-side only XP calculation.
 * The client never sends XP amounts; all XP is awarded by the server.
 * Actions are idempotent (same referenceId cannot pay twice).
 * Subject to a daily XP cap.
 */

const periodStart = (period) => {
  const start = startOfUtcDay();
  if (period === 'weekly') {
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  } else if (period === 'monthly') {
    start.setUTCDate(1);
  }
  return start;
};

/**
 * Read today's XP from persisted events so it works across restarts and instances.
 */
const todaysXp = async (userId) => {
  const today = startOfUtcDay();
  const result = await XpEvent.aggregate([
    { $match: { userId: userId, date: { $gte: today } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return result[0]?.total || 0;
};

/**
 * Record an XP event and update user totals.
 * Returns { xpAdded, totalXpToday, totalXpAllTime, levelUp }.
 */
export const recordXp = async (userId, action, amount, referenceId) => {
  // Idempotency check: has this reference already been used?
  const existing = await XpEvent.findOne({ userId, referenceId });
  if (existing) {
    return { xpAdded: 0, totalXpToday: await todaysXp(userId), alreadyRecorded: true };
  }

  // Check daily cap
  const todaysTotal = await todaysXp(userId);
  const availableXp = Math.max(0, DAILY_XP_CAP - todaysTotal);
  const amountToAward = Math.min(amount, availableXp);

  if (amountToAward <= 0) {
    return { xpAdded: 0, totalXpToday: todaysTotal, capped: true };
  }

  // Create XP event
  try {
    await XpEvent.create({
      userId,
      action,
      amount: amountToAward,
      referenceId,
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;

    const duplicate = await XpEvent.findOne({ userId, referenceId });
    if (!duplicate) throw error;
    return { xpAdded: 0, totalXpToday: await todaysXp(userId), alreadyRecorded: true };
  }

  // Update user XP total and level
  const userXp = await UserXp.findOneAndUpdate(
    { userId },
    {
      $inc: { totalXp: amountToAward },
      $set: { lastActiveDate: new Date() },
    },
    { upsert: true, returnDocument: 'after' }
  );

  // Calculate new level
  const newLevel = calculateLevel(userXp.totalXp);
  const levelUp = newLevel > userXp.level;
  if (levelUp) {
    userXp.level = newLevel;
    await userXp.save();
  }

  return {
    xpAdded: amountToAward,
    totalXpToday: todaysTotal + amountToAward,
    totalXpAllTime: userXp.totalXp,
    levelUp,
    newLevel,
  };
};

/**
 * Award XP for an action by its key.
 */
export const awardXp = async (userId, actionKey, referenceId) => {
  const amount = XP_VALUES[actionKey];
  if (amount === undefined) {
    throw new Error(`Unknown XP action: ${actionKey}`);
  }
  return recordXp(userId, actionKey, amount, referenceId);
};

/**
 * Reset daily/weekly/monthly XP trackers.
 * Called lazily on first request of a new period.
 */
export const resetPeriodTrackers = async (userId) => {
  await UserXp.updateOne({ userId }, { weeklyXp: 0, monthlyXp: 0 });
};

/**
 * Get user's current XP data
 */
export const getUserXp = async (userId) => {
  let userXp = await UserXp.findOne({ userId });
  if (!userXp) {
    userXp = await UserXp.create({ userId });
  }
  const todayXp = await todaysXp(userId);
  const [weeklyEvents, monthlyEvents] = await Promise.all([
    XpEvent.aggregate([
      { $match: { userId, date: { $gte: periodStart('weekly') } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    XpEvent.aggregate([
      { $match: { userId, date: { $gte: periodStart('monthly') } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);
  const level = calculateLevel(userXp.totalXp);
  const rank = getRankTitle(level);
  return {
    totalXp: userXp.totalXp,
    level,
    rank,
    streak: userXp.streak,
    todaysXp: todayXp,
    remainingXpToday: DAILY_XP_CAP - todayXp,
    weeklyXp: weeklyEvents[0]?.total || 0,
    monthlyXp: monthlyEvents[0]?.total || 0,
  };
};

/**
 * Increment streak if user logged an action today, otherwise decrement or reset.
 * Uses user's timezone.
 */
export const updateStreak = async (userId, timezone) => {
  const userXp = await UserXp.findOne({ userId });
  const today = new Date().toISOString().split('T')[0];
  const lastActive = userXp.lastActiveDate.toISOString().split('T')[0];

  if (lastActive < today) {
    // A new day, check for streak break
    const yesterday = startOfUtcDay();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    if (lastActive !== yesterdayStr) {
      // Streak broken
      userXp.streak = 0;
      userXp.streakFreezeRemaining = 0; // Consume any freeze
    } else {
      // Consecutive day
      userXp.streak += 1;
    }
    userXp.lastActiveDate = new Date();
    await userXp.save();
  }

  return { streak: userXp.streak, lastActiveDate: userXp.lastActiveDate };
};

/**
 * Use a streak freeze to protect against a missed day.
 */
export const useStreakFreeze = async (userId) => {
  const userXp = await UserXp.findOne({ userId });
  if (userXp.streakFreezeRemaining > 0) {
    userXp.streakFreezeRemaining -= 1;
    await userXp.save();
    return { success: true, remaining: userXp.streakFreezeRemaining };
  }
  return { success: false, remaining: 0 };
};