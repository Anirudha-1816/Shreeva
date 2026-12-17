import { Router } from 'express';
import {
  logSleep,
  getSleepHistory,
  getWeeklySummary,
  getLatest,
} from '../controllers/sleep.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { sleepLogSchema } from '../validations/sleep.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(sleepLogSchema), logSleep);
router.get('/history', getSleepHistory);
router.get('/weekly-summary', getWeeklySummary);
router.get('/latest', getLatest);

export default router;