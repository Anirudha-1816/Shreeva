import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import * as fitnessService from '../services/fitnessService.js';

export const getExercises = asyncHandler(async (req, res) => {
  const exercises = await fitnessService.getExercises();
  res.json({ success: true, data: exercises });
});

export const searchExercises = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const exercises = await fitnessService.searchExercises(q || '');
  res.json({ success: true, data: exercises });
});

export const createCustomExercise = asyncHandler(async (req, res) => {
  const exercise = await fitnessService.createCustomExercise(req.user._id, req.body);
  res.status(201).json({ success: true, data: exercise });
});

export const logWorkout = asyncHandler(async (req, res) => {
  const workout = await fitnessService.logWorkout(req.user._id, req.body);
  res.status(201).json({ success: true, data: workout });
});

export const getWorkoutHistory = asyncHandler(async (req, res) => {
  const daysParam = req.query.days ?? '30';
  if (typeof daysParam !== 'string' || !/^\d+$/.test(daysParam)) {
    throw new ApiError(400, 'Workout history days must be a non-negative integer');
  }
  const days = Number(daysParam);
  if (!Number.isSafeInteger(days) || days > 36500) {
    throw new ApiError(400, 'Workout history days must be between 0 and 36500');
  }
  const history = await fitnessService.getWorkoutHistory(req.user._id, days);
  res.json({ success: true, data: history });
});

export const deleteWorkoutProgress = asyncHandler(async (req, res) => {
  const deletedCounts = await fitnessService.deleteWorkoutProgress(req.user._id);
  res.json({ success: true, data: deletedCounts });
});

export const getSkippedWorkoutDays = asyncHandler(async (req, res) => {
  const days = await fitnessService.getSkippedWorkoutDays(req.user._id);
  res.json({ success: true, data: days });
});

export const skipWorkoutDay = asyncHandler(async (req, res) => {
  const skippedDay = await fitnessService.skipWorkoutDay(req.user._id, req.body);
  res.status(201).json({ success: true, data: skippedDay });
});

export const skipWorkoutExercise = asyncHandler(async (req, res) => {
  const skippedDay = await fitnessService.skipWorkoutExercise(req.user._id, req.body);
  res.status(201).json({ success: true, data: skippedDay });
});

export const recordBodyMetric = asyncHandler(async (req, res) => {
  const metric = await fitnessService.recordBodyMetric(req.user._id, req.body);
  res.status(201).json({ success: true, data: metric });
});

export const getBodyMetrics = asyncHandler(async (req, res) => {
  const { days = 90 } = req.query;
  const metrics = await fitnessService.getBodyMetrics(req.user._id, Number(days));
  res.json({ success: true, data: metrics });
});

export const getPredefinedSplits = asyncHandler(async (req, res) => {
  const splits = fitnessService.getPredefinedSplits();
  res.json({ success: true, data: splits });
});

export const usePredefinedSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.usePredefinedSplit(
    req.user._id,
    req.params.predefinedId,
    req.body.timeZone
  );
  res.status(201).json({ success: true, data: split });
});

export const getWorkoutSplits = asyncHandler(async (req, res) => {
  const splits = await fitnessService.getWorkoutSplits(req.user._id);
  res.json({ success: true, data: splits });
});

export const createWorkoutSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.createWorkoutSplit(req.user._id, req.body);
  res.status(201).json({ success: true, data: split });
});

export const updateWorkoutSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.updateWorkoutSplit(req.user._id, req.params.id, req.body);
  res.json({ success: true, data: split });
});

export const deleteWorkoutSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.deleteWorkoutSplit(req.user._id, req.params.id);
  res.json({ success: true, data: split });
});

export const setActiveWorkoutSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.setActiveWorkoutSplit(
    req.user._id,
    req.params.id,
    req.body.timeZone
  );
  res.json({ success: true, data: split });
});