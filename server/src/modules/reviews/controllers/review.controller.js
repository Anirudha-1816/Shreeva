import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as reviewService from '../services/reviewService.js';

export const createDailyReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createDailyReview(req.user._id, req.body);
  res.status(201).json({ success: true, data: review });
});

export const getDailyReview = asyncHandler(async (req, res) => {
  const review = await reviewService.getDailyReview(req.user._id);
  res.json({ success: true, data: review });
});

export const updateDailyReview = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const review = await reviewService.updateDailyReview(req.user._id, id, req.body);
  res.json({ success: true, data: review });
});

export const createWeeklyReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createWeeklyReview(req.user._id, req.body);
  res.status(201).json({ success: true, data: review });
});

export const getWeeklySummary = asyncHandler(async (req, res) => {
  const review = await reviewService.getWeeklySummary(req.user._id);
  res.json({ success: true, data: review });
});

export const updateWeeklyReview = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const review = await reviewService.updateWeeklyReview(req.user._id, id, req.body);
  res.json({ success: true, data: review });
});