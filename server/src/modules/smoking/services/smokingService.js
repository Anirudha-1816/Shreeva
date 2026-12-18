
import {
  SmokingProfile,
  SmokingLog,
  CravingLog,
} from '../models/smoking.model.js';

import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const initProfile = async (userId, mode, options = {}) => {
  if (!userId) {
    throw new ApiError(400, 'User ID is required');
  }

  if (!['reduce', 'quit'].includes(mode)) {
    throw new ApiError(400, 'Invalid smoking mode');
  }

  const baselineCigarettesPerDay = Number(
    options.baselineCigarettesPerDay ?? 10
  );

  const dailyTarget = Number(
    mode === 'reduce'
      ? options.dailyTarget
      : baselineCigarettesPerDay
  );

  const packPrice = Number(options.packPrice ?? 200);
  const cigarettesPerPack = Number(options.cigarettesPerPack ?? 20);

  if (
    !Number.isFinite(baselineCigarettesPerDay) ||
    baselineCigarettesPerDay < 0 ||
    !Number.isFinite(dailyTarget) ||
    dailyTarget < 0 ||
    !Number.isFinite(packPrice) ||
    packPrice < 0 ||
    !Number.isFinite(cigarettesPerPack) ||
    cigarettesPerPack <= 0
  ) {
    throw new ApiError(400, 'Invalid smoking profile options');
  }

  return SmokingProfile.create({
    userId,
    mode,
    dailyTarget,
    baselineCigarettesPerDay,
    quitDate: options.quitDate,
    packPrice,
    cigarettesPerPack,
  });
};

export const getProfile = async (userId) => {
  if (!userId) {
    throw new ApiError(400, 'User ID is required');
  }

  const profile = await SmokingProfile.findOne({ userId });

  if (!profile) {
    throw new ApiError(
      404,
      'Smoking profile not found. Please set up smoking tracking first.'
    );
  }

  return profile;
};

export const logCigarette = async (userId, data = {}) => {
  const profile = await getProfile(userId);

  const count = Number(data.count ?? 1);
  const logTime = data.time ? new Date(data.time) : new Date();

  if (!Number.isInteger(count) || count <= 0) {
    throw new ApiError(400, 'Cigarette count must be a positive integer');
  }

  if (Number.isNaN(logTime.getTime())) {
    throw new ApiError(400, 'Invalid cigarette log time');
  }

  const log = await SmokingLog.create({
    userId,
    time: logTime,
    trigger: data.trigger,
    count,
  });

  profile.lastCigaretteAt = log.time;
  await profile.save();

  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const todaysLogs = await SmokingLog.find({
    userId,
    time: {
      $gte: today,
      $lt: tomorrow,
    },
  });

  const todaysCount = todaysLogs.reduce(
    (sum, item) => sum + item.count,
    0
  );

  let xpResult;

  if (profile.mode === 'reduce' && todaysCount <= profile.dailyTarget) {
    xpResult = await recordXp(
      userId,
      'CIGARETTE_LIMIT_MET',
      20,
      `cigarette-limit-${today.toISOString()}-${userId}`
    );
  }

  return {
    log,
    profile,
    ...(xpResult && { xpResult }),
  };
};

export const logCraving = async (userId, data = {}) => {
  if (typeof data.resisted !== 'boolean') {
    throw new ApiError(400, 'Resisted status must be true or false');
  }

  const logTime = data.time ? new Date(data.time) : new Date();

  if (Number.isNaN(logTime.getTime())) {
    throw new ApiError(400, 'Invalid craving log time');
  }

  const log = await CravingLog.create({
    userId,
    time: logTime,
    notes: data.notes,
    resisted: data.resisted,
  });

  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const todaysResisted = await CravingLog.countDocuments({
    userId,
    time: {
      $gte: today,
      $lt: tomorrow,
    },
    resisted: true,
  });

  if (data.resisted && todaysResisted <= 3) {
    await recordXp(
      userId,
      'RESIST_CRAVING',
      5,
      `craving-${log._id}`
    );
  }

  const stats = await getStats(userId);

  return { log, stats };
};

export const getStats = async (userId) => {
  const profile = await getProfile(userId);

  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const todaysLogs = await SmokingLog.find({
    userId,
    time: {
      $gte: today,
      $lt: tomorrow,
    },
  });

  const todaysCount = todaysLogs.reduce(
    (sum, log) => sum + log.count,
    0
  );

  const streak =
    todaysCount === 0
      ? profile.totalCigarettesAvoided + 1
      : 0;

  const moneySavedPerDay =
    (profile.baselineCigarettesPerDay - todaysCount) *
    (profile.packPrice / profile.cigarettesPerPack);

  const moneySaved = Math.max(0, moneySavedPerDay);

  const lastWeek = new Date(today);
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 7);

  const weekLogs = await SmokingLog.find({
    userId,
    time: {
      $gte: lastWeek,
      $lt: tomorrow,
    },
    trigger: { $exists: true, $ne: null },
  });

  const triggerBreakdown = {};

  for (const log of weekLogs) {
    const trigger = log.trigger;

    triggerBreakdown[trigger] =
      (triggerBreakdown[trigger] || 0) + log.count;
  }

  return {
    profile,
    today: {
      count: todaysCount,
      target: profile.dailyTarget,
      withinLimit: todaysCount <= profile.dailyTarget,
    },
    streak,
    moneySaved: profile.moneySaved + moneySaved,
    triggerBreakdown,
  };
};

export const updateProfile = async (userId, data = {}) => {
  if (!userId) {
    throw new ApiError(400, 'User ID is required');
  }

  const updateData = withoutUserId(data);

  const profile = await SmokingProfile.findOneAndUpdate(
    { userId },
    { $set: updateData },
    {
      returnDocument: 'after',
      runValidators: true,
    }
  );

  if (!profile) {
    throw new ApiError(404, 'Smoking profile not found');
  }

  return profile;
};

export const resetProgress = async (userId) => {
  if (!userId) {
    throw new ApiError(400, 'User ID is required');
  }

  const profile = await SmokingProfile.findOneAndUpdate(
    { userId },
    {
      $set: {
        totalCigarettesAvoided: 0,
        moneySaved: 0,
        lastCigaretteAt: null,
      },
    },
    { returnDocument: 'after' }
  );

  if (!profile) {
    throw new ApiError(404, 'Smoking profile not found');
  }

  await Promise.all([
    SmokingLog.deleteMany({ userId }),
    CravingLog.deleteMany({ userId }),
  ]);

  return { message: 'Progress reset' };
};
