import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { ApiError } from '../../../utils/ApiError.js';
import { objectIdSchema } from '../../../utils/requestSchemas.js';
import {
  activateWorkoutSplitSchema,
  bodyMetricSchema,
  customExerciseSchema,
  skipWorkoutDaySchema,
  skipWorkoutExerciseSchema,
  workoutLogSchema,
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
  recordBodyMetric,
  getBodyMetrics,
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

router.use(auth);
router.get('/exercises', getExercises);
router.get('/exercises/search', searchExercises);
router.get('/splits', getWorkoutSplits);
router.get('/splits/predefined', getPredefinedSplits);
router.post('/splits/predefined/:predefinedId/use', validate(activateWorkoutSplitSchema), usePredefinedSplit);
router.post('/splits', validate(workoutSplitSchema), createWorkoutSplit);
router.put('/splits/:id', validateSplitId, validate(workoutSplitSchema), updateWorkoutSplit);
router.patch('/splits/:id/active', validateSplitId, validate(activateWorkoutSplitSchema), setActiveWorkoutSplit);
router.delete('/splits/:id', validateSplitId, deleteWorkoutSplit);
router.post('/exercises', validate(customExerciseSchema), createCustomExercise);
router.get('/workouts/skipped-days', getSkippedWorkoutDays);
router.post('/workouts/skip', validate(skipWorkoutDaySchema), skipWorkoutDay);
router.post('/workouts/skip-exercise', validate(skipWorkoutExerciseSchema), skipWorkoutExercise);
router.post('/workouts', validate(workoutLogSchema), logWorkout);
router.delete('/progress', deleteWorkoutProgress);
router.get('/workouts', getWorkoutHistory);
router.post('/metrics', validate(bodyMetricSchema), recordBodyMetric);
router.get('/metrics', getBodyMetrics);

export default router;
