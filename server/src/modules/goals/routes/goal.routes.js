import { Router } from 'express';
import {
  createGoal,
  getGoals,
  getGoal,
  updateGoal,
  addMilestone,
  completeMilestone,
  completeGoal,
  deleteGoal,
} from '../controllers/goal.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  createGoalSchema,
  createMilestoneSchema,
  updateGoalSchema,
} from '../validations/goal.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createGoalSchema), createGoal);
router.get('/', getGoals);
router.get('/:id', getGoal);
router.put('/:id', validate(updateGoalSchema), updateGoal);
router.delete('/:id', deleteGoal);
router.post('/:id/milestones', validate(createMilestoneSchema), addMilestone);
router.post('/:id/milestones/:milestoneId/complete', completeMilestone);
router.post('/:id/complete', completeGoal);

export default router;