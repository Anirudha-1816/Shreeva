import { SleepLog } from '../models/sleep.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const logSleep = async (userId, data) => {
  const sleepLog = await SleepLog.create({ ...data, userId });

  // Award XP for logging sleep
  await recordXp(
    userId,
    'LOG_SLEEP',
    10,
    `sleep-${sleepLog._id}`
  );

  return sleepLog;
};

export const getSleepHistory = async (userId, days = 30) => {
  const startDate = new Date();
  startDate.setUTCDate(startDate.getUTCDate() - days);

  const logs = await SleepLog.find({
    userId,
    bedtime: { $gte: startDate },
  }).sort({ bedtime: -1 });

  return logs;
};

export const getWeeklySummary = async (userId) => {
  const today = startOfUtcDay();
  const startOfTomorrow = startOfNextUtcDay(today);
  const weekAgo = new Date(today);
  weekAgo.setUTCDate(weekAgo.getUTCDate() - 6);

  const logs = await SleepLog.find({
    userId,
    bedtime: { $gte: weekAgo, $lt: startOfTomorrow },
  });

  if (logs.length === 0) {
    return {
      averageDuration: 0,
      averageQuality: 0,
      consistencyScore: 0,
      logs,
    };
  }

  const totalDuration = logs.reduce((sum, l) => sum + (l.duration || 0), 0);
  const totalQuality = logs.reduce((sum, l) => sum + (l.quality || 0), 0);
  const averageDuration = totalDuration / logs.length;
  const averageQuality = totalQuality / logs.length;

  // Consistency: count nights within 1 hour of target 8 hours
  let consistencyCount = 0;
  for (const log of logs) {
    if (Math.abs((log.duration || 0) - 8) <= 1) {
      consistencyCount++;
    }
  }
  const consistencyScore = (consistencyCount / logs.length) * 100;

  return {
    averageDuration,
    averageQuality,
    consistencyScore: Math.round(consistencyScore),
    logs,
  };
};

export const getLatest = async (userId) => {
  const log = await SleepLog.findOne({ userId }).sort({ bedtime: -1 });
  return log;
};