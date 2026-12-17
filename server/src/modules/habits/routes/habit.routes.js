import { Router } from 'express';
import {
  createHabit,
  getHabits,
  logHabit,
  getTodaysActivityCount,
  updateHabit,
  deleteHabit,
  deleteHabitLog,
} from '../controllers/habit.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { createHabitSchema, logHabitSchema, updateHabitSchema } from '../validations/habit.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createHabitSchema), createHabit);
router.get('/', getHabits);
router.get('/today-count', getTodaysActivityCount);
router.post('/:habitId/log', validate(logHabitSchema), logHabit);
router.put('/:habitId', validate(updateHabitSchema), updateHabit);
router.delete('/:habitId', deleteHabit);
router.delete('/:habitId/logs/:logId', deleteHabitLog);

export default router;