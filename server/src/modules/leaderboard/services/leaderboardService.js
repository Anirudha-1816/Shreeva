import { UserXp } from '../../gamification/models/userXp.model.js';
import { User } from '../../auth/models/user.model.js';
import { UserSettings } from '../../settings/models/userSettings.model.js';
import { XpEvent } from '../../gamification/models/xpEvent.model.js';
import { getProfilePhoto } from '../../auth/services/profilePhotoService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { startOfUtcDay } from '../../../utils/date.js';

const VALID_PERIODS = ['all_time', 'weekly', 'monthly'];

const periodStart = (period) => {
  const start = startOfUtcDay();
  if (period === 'weekly') {
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  } else if (period === 'monthly') {
    start.setUTCDate(1);
  }
  return start;
};

export const getPeriodTotals = async (period, userIds) => {
  if (period === 'all_time') {
    return UserXp.find({ userId: { $in: userIds } })
      .select('userId totalXp level')
      .lean()
      .then((profiles) => profiles.map((profile) => ({
        userId: profile.userId,
        xp: profile.totalXp,
        level: profile.level,
      })).sort((left, right) =>
        right.xp - left.xp || left.userId.toString().localeCompare(right.userId.toString())
      ));
  }

  return XpEvent.aggregate([
    {
      $match: {
        userId: { $in: userIds },
        date: { $gte: periodStart(period) },
      },
    },
    {
      $group: {
        _id: '$userId',
        xp: { $sum: '$amount' },
      },
    },
    { $sort: { xp: -1, _id: 1 } },
  ]).then(async (totals) => {
    const profiles = await UserXp.find({ userId: { $in: totals.map((item) => item._id) } })
      .select('userId level')
      .lean();
    const levelByUserId = new Map(
      profiles.map((profile) => [profile.userId.toString(), profile.level])
    );
    return totals.map((item) => ({
      userId: item._id,
      xp: item.xp,
      level: levelByUserId.get(item._id.toString()) || 0,
    }));
  });
};

export const getLeaderboard = async (period = 'all_time', page = 1, limit = 20) => {
  if (!VALID_PERIODS.includes(period)) {
    throw new ApiError(400, 'Invalid leaderboard period');
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;
  const settings = await UserSettings.find({ leaderboardVisibility: true })
    .select('userId displayName')
    .lean();
  const settingsByUserId = new Map(
    settings.map((setting) => [setting.userId.toString(), setting])
  );
  const totals = await getPeriodTotals(period, settings.map((setting) => setting.userId));
  const pageTotals = totals.slice(skip, skip + safeLimit);
  const users = await User.find({ _id: { $in: pageTotals.map((item) => item.userId) } })
    .select('displayName fullName profilePhoto.uploadedAt')
    .lean();
  const usersById = new Map(users.map((user) => [user._id.toString(), user]));

  return pageTotals.map((item, index) => {
    const id = item.userId.toString();
    const user = usersById.get(id);
    const setting = settingsByUserId.get(id);
    return {
      rank: skip + index + 1,
      userId: id,
      displayName: setting?.displayName || user?.displayName || user?.fullName || 'Anonymous',
      hasProfilePhoto: Boolean(user?.profilePhoto?.uploadedAt),
      profilePhotoUpdatedAt: user?.profilePhoto?.uploadedAt || null,
      level: item.level,
      xp: item.xp,
    };
  });
};

export const getLeaderboardProfilePhoto = async (userId) => {
  const setting = await UserSettings.findOne({ userId }).select('leaderboardVisibility').lean();
  if (!setting?.leaderboardVisibility) throw new ApiError(404, 'Profile photo not found.');
  return getProfilePhoto(userId);
};

export const getUserRanking = async (userId, period = 'all_time') => {
  if (!VALID_PERIODS.includes(period)) {
    throw new ApiError(400, 'Invalid leaderboard period');
  }

  const userXp = await UserXp.findOne({ userId }).select('totalXp level').lean();
  if (!userXp) return { rank: null, xp: 0, level: 0 };

  const setting = await UserSettings.findOne({ userId }).select('leaderboardVisibility').lean();
  if (!setting?.leaderboardVisibility) {
    const xp = period === 'all_time'
      ? userXp.totalXp
      : (await getPeriodTotals(period, [userId]))[0]?.xp || 0;
    return { rank: null, xp, level: userXp.level };
  }

  const visibleSettings = await UserSettings.find({ leaderboardVisibility: true })
    .select('userId')
    .lean();
  const totals = await getPeriodTotals(
    period,
    visibleSettings.map((visibleSetting) => visibleSetting.userId)
  );
  const current = totals.find((item) => item.userId.toString() === userId.toString());
  if (!current) return { rank: null, xp: 0, level: userXp.level };

  return {
    rank: totals.filter((item) => item.xp > current.xp).length + 1,
    xp: current.xp,
    level: userXp.level,
  };
};