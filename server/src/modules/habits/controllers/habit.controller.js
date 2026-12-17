import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as habitService from '../services/habitService.js';

export const createHabit = asyncHandler(async (req, res) => {
  const habit = await habitService.createHabit(req.user._id, req.body);
  res.status(201).json({ success: true, data: habit });
});

export const getHabits = asyncHandler(async (req, res) => {
  const habits = await habitService.getHabits(req.user._id);
  res.json({ success: true, data: habits });
});

export const logHabit = asyncHandler(async (req, res) => {
  const { habitId } = req.params;
  const result = await habitService.logHabit(req.user._id, habitId, req.body);
  res.status(201).json({ success: true, data: result });
});

export const getTodaysActivityCount = asyncHandler(async (req, res) => {
  const count = await habitService.getTodaysActivityCount(req.user._id);
  res.json({ success: true, data: { count } });
});

export const updateHabit = asyncHandler(async (req, res) => {
  const { habitId } = req.params;
  const habit = await habitService.updateHabit(req.user._id, habitId, req.body);
  res.json({ success: true, data: habit });
});

export const deleteHabit = asyncHandler(async (req, res) => {
  const { habitId } = req.params;
  const result = await habitService.deleteHabit(req.user._id, habitId);
  res.json({ success: true, data: result });
});

export const deleteHabitLog = asyncHandler(async (req, res) => {
  const { habitId, logId } = req.params;
  const log = await habitService.deleteHabitLog(req.user._id, habitId, logId);
  res.json({ success: true, data: log });
});