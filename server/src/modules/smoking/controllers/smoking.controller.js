
import * as smokingService from '../services/smokingService.js';
import { asyncHandler } from '../../../utils/asyncHandler.js';

export const initProfile = asyncHandler(async (req, res) => {
  const profile = await smokingService.initProfile(
    req.user._id,
    req.body.mode,
    req.body.options
  );
  res.status(201).json({ success: true, data: profile });
});

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await smokingService.getProfile(req.user._id);
  res.json({ success: true, data: profile });
});

export const logCigarette = asyncHandler(async (req, res) => {
  const result = await smokingService.logCigarette(req.user._id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const logCraving = asyncHandler(async (req, res) => {
  const result = await smokingService.logCraving(req.user._id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await smokingService.getStats(req.user._id);
  res.json({ success: true, data: stats });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const profile = await smokingService.updateProfile(req.user._id, req.body);
  res.json({ success: true, data: profile });
});

export const resetProgress = asyncHandler(async (req, res) => {
  const result = await smokingService.resetProgress(req.user._id);
  res.json({ success: true, data: result });
});
