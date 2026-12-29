import { Task } from '../models/task.model.js';
import { Goal } from '../../goals/models/goal.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { checkAchievements } from '../../gamification/services/achievementService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const createTask = async (userId, data) => {
  if (data.goalId && !await Goal.exists({ _id: data.goalId, userId })) {
    throw new ApiError(404, 'Goal not found');
  }
  const task = await Task.create({ ...data, userId });
  return task;
};

export const getTasks = async (userId, { status, tag, view = 'today', page = 1, limit = 20 } = {}) => {
  const query = { userId };
  const skip = (page - 1) * limit;

  if (status && status !== 'all') {
    query.status = status;
  }

  if (tag) {
    query.tags = { $in: [tag] };
  }

  const tasks = await Task.find(query)
    .sort({ dueDate: 1 })
    .skip(skip)
    .limit(limit)
    .lean();

  return { tasks, page, limit };
};

export const getTodayTasks = async (userId, page = 1, limit = 20) => {
  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const query = {
    userId,
    $or: [
      { dueDate: { $gte: today, $lt: tomorrow } },
      { dueDate: { $exists: false } },
    ],
  };

  const tasks = await Task.find(query)
    .sort({ priority: -1, dueDate: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  return tasks;
};

export const getOverdueTasks = async (userId) => {
  const tasks = await Task.find({
    userId: userId,
    dueDate: { $lt: startOfUtcDay() },
    status: { $ne: 'done' },
  }).sort({ dueDate: 1 });
  return tasks;
};

export const getTask = async (userId, taskId) => {
  const task = await Task.findOne({ userId, _id: taskId })
    .populate('goalId', 'title')
    .lean();
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }
  return task;
};

export const completeTask = async (userId, taskId) => {
  const task = await Task.findOne({ userId, _id: taskId });
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  if (task.status === 'done') {
    return { task, alreadyCompleted: true };
  }

  // Mark as completed
  task.status = 'done';
  task.completedAt = new Date();
  await task.save();

  // Award XP
  const priorityBonus = task.priority === 'high' ? 5 : 0;
  const xpResult = await recordXp(
    userId,
    'COMPLETE_TASK',
    priorityBonus + 10,
    `task-${task._id}`
  );

  // Check for achievements after task completion
  await checkAchievements(userId, 'COMPLETE_TASK', `task-${task._id}`);

  return { task, xpResult };
};

export const updateTask = async (userId, taskId, data) => {
  if (data.goalId && !await Goal.exists({ _id: data.goalId, userId })) {
    throw new ApiError(404, 'Goal not found');
  }
  const task = await Task.findOneAndUpdate(
    { userId, _id: taskId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }
  return task;
};

export const deleteTask = async (userId, taskId) => {
  const task = await Task.findOneAndDelete({ userId, _id: taskId });
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }
  return { message: 'Task deleted' };
};