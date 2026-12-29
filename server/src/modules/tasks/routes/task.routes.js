import { Router } from 'express';
import {
  createTask,
  getTasks,
  getTodayTasks,
  getOverdueTasks,
  getTask,
  completeTask,
  updateTask,
  deleteTask,
} from '../controllers/task.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { createTaskSchema, updateTaskSchema } from '../validations/task.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createTaskSchema), createTask);
router.get('/', getTasks);
router.get('/today', getTodayTasks);
router.get('/overdue', getOverdueTasks);
router.get('/:id', getTask);
router.patch('/:id/complete', completeTask);
router.put('/:id', validate(updateTaskSchema), updateTask);
router.delete('/:id', deleteTask);

export default router;