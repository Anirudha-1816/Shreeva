import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import { dashboardAnalyticsQuerySchema } from '../validations/dashboard.validator.js';
import {
  getDashboardAnalytics as fetchDashboardAnalytics,
  getSummary,
} from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getSummary(req.user._id);
  res.json({ success: true, data });
});

export const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const result = dashboardAnalyticsQuerySchema.safeParse(req.query);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    throw new ApiError(400, 'Validation failed', errors);
  }

  const data = await fetchDashboardAnalytics(req.user._id, result.data.range);
  res.json({ success: true, data });
});