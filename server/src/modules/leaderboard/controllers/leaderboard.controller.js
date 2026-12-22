import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import { objectIdSchema } from '../../../utils/requestSchemas.js';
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

export const getLeaderboardProfilePhoto = asyncHandler(async (req, res) => {
  const parsedUserId = objectIdSchema.safeParse(req.params.userId);
  if (!parsedUserId.success) throw new ApiError(400, 'Invalid user ID.');

  const { buffer, mimeType } = await leaderboardService.getLeaderboardProfilePhoto(parsedUserId.data);
  res
    .status(200)
    .set({
      'Cache-Control': 'private, no-store, max-age=0',
      'Content-Length': String(buffer.length),
      'Content-Type': mimeType,
      'Content-Disposition': 'inline',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(buffer);
});