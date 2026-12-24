import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as goalService from '../services/goalService.js';

export const createGoal = asyncHandler(async (req, res) => {
  const goal = await goalService.createGoal(req.user._id, req.body);
  res.status(201).json({ success: true, data: goal });
});

export const getGoals = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const goals = await goalService.getGoals(req.user._id, status);
  res.json({ success: true, data: goals });
});

export const getGoal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const goal = await goalService.getGoal(req.user._id, id);
  res.json({ success: true, data: goal });
});

export const updateGoal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const goal = await goalService.updateGoal(req.user._id, id, req.body);
  res.json({ success: true, data: goal });
});

export const addMilestone = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await goalService.addMilestone(req.user._id, id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const completeMilestone = asyncHandler(async (req, res) => {
  const { id, milestoneId } = req.params;
  const result = await goalService.completeMilestone(req.user._id, id, milestoneId);
  res.json({ success: true, data: result });
});

export const completeGoal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const goal = await goalService.completeGoal(req.user._id, id);
  res.json({ success: true, data: goal });
});

export const deleteGoal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await goalService.deleteGoal(req.user._id, id);
  res.json({ success: true, data: result });
});