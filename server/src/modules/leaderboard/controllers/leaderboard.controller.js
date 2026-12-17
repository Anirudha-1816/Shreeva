import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as leaderboardService from '../services/leaderboardService.js';

export const getLeaderboard = asyncHandler(async (req, res) => {
  const { period = 'all_time', page = 1, limit = 20 } = req.query;
  const leaderboard = await leaderboardService.getLeaderboard(period, Number(page), Number(limit));
  res.json({ success: true, data: leaderboard });
});

export const getUserRanking = asyncHandler(async (req, res) => {
  const { period = 'all_time' } = req.query;
  const ranking = await leaderboardService.getUserRanking(req.user._id, period);
  res.json({ success: true, data: ranking });
});