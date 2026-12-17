import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as sleepService from '../services/sleepService.js';

export const logSleep = asyncHandler(async (req, res) => {
  const sleepLog = await sleepService.logSleep(req.user._id, req.body);
  res.status(201).json({ success: true, data: sleepLog });
});

export const getSleepHistory = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  const logs = await sleepService.getSleepHistory(req.user._id, Number(days));
  res.json({ success: true, data: logs });
});

export const getWeeklySummary = asyncHandler(async (req, res) => {
  const summary = await sleepService.getWeeklySummary(req.user._id);
  res.json({ success: true, data: summary });
});

export const getLatest = asyncHandler(async (req, res) => {
  const log = await sleepService.getLatest(req.user._id);
  res.json({ success: true, data: log });
});