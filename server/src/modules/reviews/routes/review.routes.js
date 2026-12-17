import { Router } from 'express';
import {
  createDailyReview,
  getDailyReview,
  updateDailyReview,
  createWeeklyReview,
  getWeeklySummary,
  updateWeeklyReview,
} from '../controllers/review.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  dailyReviewSchema,
  updateDailyReviewSchema,
  updateWeeklyReviewSchema,
  weeklyReviewSchema,
} from '../validations/review.validator.js';

const router = Router();

router.use(auth);

// Daily review
router.post('/daily', validate(dailyReviewSchema), createDailyReview);
router.get('/daily', getDailyReview);
router.put('/daily/:id', validate(updateDailyReviewSchema), updateDailyReview);

// Weekly review
router.post('/weekly', validate(weeklyReviewSchema), createWeeklyReview);
router.get('/weekly', getWeeklySummary);
router.put('/weekly/:id', validate(updateWeeklyReviewSchema), updateWeeklyReview);

export default router;