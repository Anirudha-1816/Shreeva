import { Router } from 'express';
import {
  createTask,
  getTasks,
  getTodayTasks,
  getOverdueTasks,
  getSchedulableTasks,
  getTask,
  getSubtasks,
  addSubtask,
  updateSubtask,
  deleteSubtask,
  completeTask,
  updateTask,
  deleteTask,
} from '../controllers/task.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  createTaskSchema,
  createSubtaskSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../validations/task.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createTaskSchema), createTask);
router.get('/', getTasks);
router.get('/today', getTodayTasks);
router.get('/overdue', getOverdueTasks);
router.get('/schedulable', getSchedulableTasks);
router.get('/:id/subtasks', getSubtasks);
router.post('/:id/subtasks', validate(createSubtaskSchema), addSubtask);
router.patch('/:id/subtasks/:subtaskId', validate(updateSubtaskSchema), updateSubtask);
router.delete('/:id/subtasks/:subtaskId', deleteSubtask);
router.get('/:id', getTask);
router.patch('/:id/complete', completeTask);
router.put('/:id', validate(updateTaskSchema), updateTask);
router.delete('/:id', deleteTask);

export default router;