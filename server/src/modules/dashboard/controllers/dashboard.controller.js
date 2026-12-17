import { asyncHandler } from '../../../utils/asyncHandler.js';
import { getSummary } from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getSummary(req.user._id);
  res.json({ success: true, data });
});