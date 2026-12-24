import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { ApiError } from '../../../utils/ApiError.js';
import { objectIdSchema } from '../../../utils/requestSchemas.js';
import { uploadBodyMetricPhoto as parseBodyMetricPhotoUpload } from '../middleware/bodyMetricPhotoUpload.js';
import {
  bodyMetricSchema,
  customExerciseSchema,
  createSkippedWorkoutSessionSchema,
  finishWorkoutSessionSchema,
  skipWorkoutDaySchema,
  skipWorkoutExerciseSchema,
  skipWorkoutSessionSchema,
  startWorkoutSessionSchema,
  updateWorkoutSessionSchema,
  workoutLogSchema,
  workoutSessionIdSchema,
  workoutSplitSchema,
} from '../validations/fitness.validator.js';
import {
  getExercises,
  searchExercises,
  createCustomExercise,
  logWorkout,
  getWorkoutHistory,
  deleteWorkoutProgress,
  getSkippedWorkoutDays,
  skipWorkoutDay,
  skipWorkoutExercise,
  startWorkoutSession,
  getActiveWorkoutSession,
  getWorkoutSessions,
  getWorkoutSession,
  updateWorkoutSession,
  editCompletedWorkoutSession,
  finishWorkoutSession,
  skipWorkoutSession,
  createSkippedWorkoutSession,
  deleteWorkoutSession,
  recordBodyMetric,
  updateBodyMetric,
  getBodyMetrics,
  getBodyMetricPhotos,
  uploadBodyMetricPhoto as saveBodyMetricPhoto,
  getBodyMetricPhoto,
  removeBodyMetricPhoto,
  deleteBodyMetric,
  getPredefinedSplits,
  usePredefinedSplit,
  getWorkoutSplits,
  createWorkoutSplit,
  updateWorkoutSplit,
  deleteWorkoutSplit,
  setActiveWorkoutSplit,
} from '../controllers/fitness.controller.js';

const router = Router();

const validateSplitId = (req, res, next) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return next(new ApiError(400, 'Invalid workout split id'));
  }
  return next();
};

const validateBodyMetricId = (req, res, next) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return next(new ApiError(400, 'Invalid body metric id'));
  }
  return next();
};

const validateWorkoutSessionId = (req, res, next) => {
  if (!workoutSessionIdSchema.safeParse(req.params.sessionId).success) {
    return next(new ApiError(400, 'Invalid workout session id'));
  }
  return next();
};

router.use(auth);
router.get('/exercises', getExercises);
router.get('/exercises/search', searchExercises);
router.get('/splits', getWorkoutSplits);
router.get('/splits/predefined', getPredefinedSplits);
router.post('/splits/predefined/:predefinedId/use', usePredefinedSplit);
router.post('/splits', validate(workoutSplitSchema), createWorkoutSplit);
router.put('/splits/:id', validateSplitId, validate(workoutSplitSchema), updateWorkoutSplit);
router.patch('/splits/:id/active', validateSplitId, setActiveWorkoutSplit);
router.delete('/splits/:id', validateSplitId, deleteWorkoutSplit);
router.post('/exercises', validate(customExerciseSchema), createCustomExercise);
router.get('/workouts/skipped-days', getSkippedWorkoutDays);
router.post('/workouts/skip', validate(skipWorkoutDaySchema), skipWorkoutDay);
router.post('/workouts/skip-exercise', validate(skipWorkoutExerciseSchema), skipWorkoutExercise);
router.post('/workouts/sessions', validate(startWorkoutSessionSchema), startWorkoutSession);
router.post('/workouts/sessions/skipped', validate(createSkippedWorkoutSessionSchema), createSkippedWorkoutSession);
router.get('/workouts/sessions/active', getActiveWorkoutSession);
router.get('/workouts/sessions', getWorkoutSessions);
router.get('/workouts/sessions/:sessionId', validateWorkoutSessionId, getWorkoutSession);
router.put('/workouts/sessions/:sessionId', validateWorkoutSessionId, validate(updateWorkoutSessionSchema), updateWorkoutSession);
router.patch('/workouts/sessions/:sessionId', validateWorkoutSessionId, validate(updateWorkoutSessionSchema), editCompletedWorkoutSession);
router.post('/workouts/sessions/:sessionId/finish', validateWorkoutSessionId, validate(finishWorkoutSessionSchema), finishWorkoutSession);
router.post('/workouts/sessions/:sessionId/skip', validateWorkoutSessionId, validate(skipWorkoutSessionSchema), skipWorkoutSession);
router.delete('/workouts/sessions/:sessionId', validateWorkoutSessionId, deleteWorkoutSession);
router.post('/workouts', validate(workoutLogSchema), logWorkout);
router.delete('/progress', deleteWorkoutProgress);
router.get('/workouts', getWorkoutHistory);
router.get('/metrics/photos', getBodyMetricPhotos);
router.get('/metrics/:id/photo', validateBodyMetricId, getBodyMetricPhoto);
router.post('/metrics/:id/photo', validateBodyMetricId, parseBodyMetricPhotoUpload, saveBodyMetricPhoto);
router.put('/metrics/:id/photo', validateBodyMetricId, parseBodyMetricPhotoUpload, saveBodyMetricPhoto);
router.delete('/metrics/:id/photo', validateBodyMetricId, removeBodyMetricPhoto);
router.put('/metrics/:id', validateBodyMetricId, validate(bodyMetricSchema), updateBodyMetric);
router.delete('/metrics/:id', validateBodyMetricId, deleteBodyMetric);
router.post('/metrics', validate(bodyMetricSchema), recordBodyMetric);
router.get('/metrics', getBodyMetrics);

export default router;
