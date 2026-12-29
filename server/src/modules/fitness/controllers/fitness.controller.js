import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import { detectBodyMetricPhotoMimeType } from '../middleware/bodyMetricPhotoUpload.js';
import * as fitnessService from '../services/fitnessService.js';
import * as bodyMetricPhotoService from '../services/bodyMetricPhotoService.js';
import * as workoutSessionService from '../services/workoutSessionService.js';

export const getExercises = asyncHandler(async (req, res) => {
  const exercises = await fitnessService.getExercises(req.user._id);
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

export const startWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.startWorkoutSession(req.user._id, req.body);
  res.status(201).json({ success: true, data: session });
});

export const getActiveWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.getActiveWorkoutSession(req.user._id);
  res.json({ success: true, data: session });
});

export const getWorkoutSessions = asyncHandler(async (req, res) => {
  const daysParam = req.query.days ?? '30';
  if (typeof daysParam !== 'string' || !/^\d+$/.test(daysParam)) {
    throw new ApiError(400, 'Workout session days must be a non-negative integer');
  }
  const days = Number(daysParam);
  if (!Number.isSafeInteger(days) || days > 36500) {
    throw new ApiError(400, 'Workout session days must be between 0 and 36500');
  }
  const sessions = await workoutSessionService.getWorkoutSessions(req.user._id, days);
  res.json({ success: true, data: sessions });
});

export const getWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.getWorkoutSession(req.user._id, req.params.sessionId);
  res.json({ success: true, data: session });
});

export const updateWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.updateWorkoutSession(
    req.user._id,
    req.params.sessionId,
    req.body
  );
  res.json({ success: true, data: session });
});

export const editCompletedWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.editCompletedWorkoutSession(
    req.user._id,
    req.params.sessionId,
    req.body
  );
  res.json({ success: true, data: session });
});

export const finishWorkoutSession = asyncHandler(async (req, res) => {
  const result = await workoutSessionService.finishWorkoutSession(
    req.user._id,
    req.params.sessionId,
    req.body
  );
  res.json({
    success: true,
    data: { session: result.session, xpAwarded: result.xpAwarded },
  });
});

export const skipWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.skipWorkoutSession(
    req.user._id,
    req.params.sessionId,
    req.body
  );
  res.json({ success: true, data: session });
});

export const createSkippedWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.createSkippedWorkoutSession(req.user._id, req.body);
  res.status(201).json({ success: true, data: session });
});

export const deleteWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutSessionService.deleteWorkoutSession(req.user._id, req.params.sessionId);
  res.json({ success: true, data: session });
});

export const recordBodyMetric = asyncHandler(async (req, res) => {
  const metric = await fitnessService.recordBodyMetric(req.user._id, req.body);
  res.status(201).json({ success: true, data: metric });
});

export const updateBodyMetric = asyncHandler(async (req, res) => {
  const metric = await fitnessService.updateBodyMetric(req.user._id, req.params.id, req.body);
  res.json({ success: true, data: metric });
});

export const getBodyMetrics = asyncHandler(async (req, res) => {
  const { days = 90 } = req.query;
  const metrics = await fitnessService.getBodyMetrics(req.user._id, Number(days));
  res.json({ success: true, data: metrics });
});

export const getBodyMetricPhotos = asyncHandler(async (req, res) => {
  const photos = await bodyMetricPhotoService.listBodyMetricPhotos(req.user._id);
  res
    .set('Cache-Control', 'private, no-store, max-age=0')
    .json({ success: true, data: photos });
});

export const uploadBodyMetricPhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose a photo to upload.');
  const mimeType = detectBodyMetricPhotoMimeType(req.file.buffer);
  const photo = await bodyMetricPhotoService.saveBodyMetricPhoto(
    req.user._id,
    req.params.id,
    req.file,
    mimeType
  );
  res.json({ success: true, data: photo });
});

export const getBodyMetricPhoto = asyncHandler(async (req, res) => {
  const { buffer, mimeType } = await bodyMetricPhotoService.getBodyMetricPhoto(
    req.user._id,
    req.params.id
  );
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

export const removeBodyMetricPhoto = asyncHandler(async (req, res) => {
  const result = await bodyMetricPhotoService.removeBodyMetricPhoto(
    req.user._id,
    req.params.id
  );
  res.json({ success: true, data: result });
});

export const deleteBodyMetric = asyncHandler(async (req, res) => {
  const result = await bodyMetricPhotoService.deleteBodyMetric(req.user._id, req.params.id);
  res.json({ success: true, data: result });
});

export const getPredefinedSplits = asyncHandler(async (req, res) => {
  const splits = fitnessService.getPredefinedSplits();
  res.json({ success: true, data: splits });
});

export const usePredefinedSplit = asyncHandler(async (req, res) => {
  const split = await fitnessService.usePredefinedSplit(
    req.user._id,
    req.params.predefinedId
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
    req.params.id
  );
  res.json({ success: true, data: split });
});