import mongoose from 'mongoose';
import { Task } from '../models/task.model.js';
import { Goal } from '../../goals/models/goal.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { checkAchievements } from '../../gamification/services/achievementService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';
import {
  awardDayPlanCompletion,
  unlinkTaskFromPlans,
} from '../../dayPlanning/services/dayPlanService.js';

const taskIdIsValid = (id) => mongoose.isValidObjectId(id);
const taskTypeOf = (task) => task.taskType || (task.subtasks?.length ? 'complex' : 'normal');
const dateValue = (value) => (value == null ? null : new Date(value).getTime());

const getTaskProgress = (subtasks = []) => {
  const completed = subtasks.filter((subtask) => subtask.completed).length;
  const total = subtasks.length;
  return {
    completed,
    total,
    percentage: total ? Math.round((completed / total) * 100) : 0,
  };
};

const toTaskResponse = (task) => {
  if (!task) return task;
  const response = typeof task.toObject === 'function' ? task.toObject() : { ...task };
  response.taskType = taskTypeOf(response);
  if (response.taskType === 'complex') {
    response.subtasks = response.subtasks || [];
    response.progress = getTaskProgress(response.subtasks);
    const allComplete = response.progress.total > 0
      && response.progress.completed === response.progress.total;
    response.status = allComplete ? 'done' : response.status === 'done' ? 'todo' : response.status;
    if (!allComplete) response.completedAt = null;
  } else {
    delete response.subtasks;
    delete response.progress;
  }
  return response;
};

const requireValidTaskId = (id) => {
  if (!taskIdIsValid(id)) throw new ApiError(400, 'Invalid task ID');
};

const requireValidSubtaskId = (id) => {
  if (!taskIdIsValid(id)) throw new ApiError(400, 'Invalid subtask ID');
};

const normalizeSubtaskDates = (data) => ({
  ...data,
  ...(typeof data.dueDate === 'string' ? { dueDate: new Date(data.dueDate) } : {}),
});

const completedSubtasksExpression = {
  $filter: {
    input: { $ifNull: ['$subtasks', []] },
    as: 'subtask',
    cond: { $eq: ['$$subtask.completed', true] },
  },
};

const allSubtasksCompleteExpression = {
  $and: [
    { $gt: [{ $size: { $ifNull: ['$subtasks', []] } }, 0] },
    { $eq: [{ $size: completedSubtasksExpression }, { $size: { $ifNull: ['$subtasks', []] } }] },
  ],
};

// Old documents with embedded subtasks are normalized as Complex without discarding user data.
export const normalizeLegacyTasks = async (userId) => {
  await Task.updateMany(
    {
      userId,
      taskType: { $exists: false },
    },
    [{
      $set: {
        taskType: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ['$subtasks', []] } }, 0] },
            'complex',
            'normal',
          ],
        },
        status: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ['$subtasks', []] } }, 0] },
            {
              $cond: [
                allSubtasksCompleteExpression,
                'done',
                { $cond: [{ $eq: ['$status', 'done'] }, 'todo', '$status'] },
              ],
            },
            '$status',
          ],
        },
        completedAt: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ['$subtasks', []] } }, 0] },
            {
              $cond: [
                allSubtasksCompleteExpression,
                  '$completedAt',
                '$$REMOVE',
              ],
            },
            '$completedAt',
          ],
        },
      },
    }],
    { timestamps: false, updatePipeline: true }
  );
};

const updateParentCompletion = (subtasksExpression, now) => [
  { $set: { subtasks: subtasksExpression } },
  {
    $set: {
      status: {
        $cond: [
          allSubtasksCompleteExpression,
          'done',
          { $cond: [{ $eq: ['$status', 'done'] }, 'todo', '$status'] },
        ],
      },
      completedAt: {
        $cond: [
          allSubtasksCompleteExpression,
          { $cond: [{ $eq: ['$status', 'done'] }, '$completedAt', now] },
          null,
        ],
      },
      updatedAt: now,
    },
  },
];

const ensureOwnedTask = async (userId, taskId) => {
  requireValidTaskId(taskId);
  const task = await Task.findOne({ userId, _id: taskId });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
};

const ensureComplexTask = async (userId, taskId) => {
  const task = await ensureOwnedTask(userId, taskId);
  if (taskTypeOf(task) !== 'complex') {
    throw new ApiError(400, 'Subtasks can only be managed on Complex Tasks');
  }
  return task;
};

const awardTaskCompletion = async (userId, task) => {
  const priorityBonus = task.priority === 'high' ? 5 : 0;
  const xpResult = await recordXp(
    userId,
    'COMPLETE_TASK',
    priorityBonus + 10,
    `task-${task._id}`
  );
  await checkAchievements(userId, 'COMPLETE_TASK', `task-${task._id}`);
  return xpResult;
};

export const createTask = async (userId, data) => {
  const taskType = data.taskType || 'normal';
  if (taskType === 'normal' && data.subtasks?.length) {
    throw new ApiError(400, 'Normal Tasks cannot contain subtasks');
  }
  if (data.goalId && !await Goal.exists({ _id: data.goalId, userId })) {
    throw new ApiError(404, 'Goal not found');
  }
  const task = await Task.create({
    ...data,
    taskType,
    status: 'todo',
    completedAt: undefined,
    ...(taskType === 'complex'
      ? { subtasks: (data.subtasks || []).map((subtask) => ({ ...subtask, completed: false })) }
      : { subtasks: undefined }),
    userId,
  });
  return toTaskResponse(task);
};

export const getTasks = async (userId, { status, tag, view = 'today', page = 1, limit = 20 } = {}) => {
  await normalizeLegacyTasks(userId);
  const query = { userId };
  const skip = (page - 1) * limit;

  if (status && status !== 'all') query.status = status;
  if (tag) query.tags = { $in: [tag] };

  const tasks = await Task.find(query)
    .sort({ status: 1, dueDate: 1 })
    .skip(skip)
    .limit(limit)
    .lean();

  return { tasks: tasks.map(toTaskResponse), page, limit };
};

export const getTodayTasks = async (userId, page = 1, limit = 20) => {
  await normalizeLegacyTasks(userId);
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

  return tasks.map(toTaskResponse);
};

export const getOverdueTasks = async (userId) => {
  await normalizeLegacyTasks(userId);
  const tasks = await Task.find({
    userId,
    dueDate: { $lt: startOfUtcDay() },
    status: { $ne: 'done' },
  }).sort({ dueDate: 1 }).lean();
  return tasks.map(toTaskResponse);
};

export const getSchedulableTasks = async (userId, search = '') => {
  await normalizeLegacyTasks(userId);
  const query = { userId, status: { $ne: 'done' } };
  const normalizedSearch = String(search).trim();
  if (normalizedSearch) {
    const escapedSearch = normalizedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.title = { $regex: escapedSearch, $options: 'i' };
  }
  const tasks = await Task.find(query)
    .select('title status taskType priority dueDate dueTime')
    .sort({ dueDate: 1, priority: -1, title: 1 })
    .limit(100)
    .lean();
  return tasks.map(toTaskResponse);
};

export const getTask = async (userId, taskId) => {
  requireValidTaskId(taskId);
  await normalizeLegacyTasks(userId);
  const task = await Task.findOne({ userId, _id: taskId })
    .populate('goalId', 'title')
    .lean();
  if (!task) throw new ApiError(404, 'Task not found');
  return toTaskResponse(task);
};

export const completeTask = async (userId, taskId) => {
  requireValidTaskId(taskId);
  await normalizeLegacyTasks(userId);
  const task = await ensureOwnedTask(userId, taskId);
  if (taskTypeOf(task) === 'complex') {
    throw new ApiError(400, 'Complex Task completion is determined by its subtasks');
  }
  if (task.status === 'done') {
    await awardDayPlanCompletion(userId, task);
    return { task, alreadyCompleted: true };
  }

  task.status = 'done';
  task.completedAt = new Date();
  await task.save();
  const xpResult = await awardTaskCompletion(userId, task);
  await awardDayPlanCompletion(userId, task);
  return { task, xpResult };
};

export const updateTask = async (userId, taskId, data) => {
  requireValidTaskId(taskId);
  if (data.goalId && !await Goal.exists({ _id: data.goalId, userId })) {
    throw new ApiError(404, 'Goal not found');
  }
  await normalizeLegacyTasks(userId);
  const existing = await ensureOwnedTask(userId, taskId);
  if (taskTypeOf(existing) === 'complex' && Object.hasOwn(data, 'status')) {
    throw new ApiError(400, 'Complex Task status is determined by its subtasks');
  }
  if (existing.status === 'done' && data.status && data.status !== 'done') {
    throw new ApiError(400, 'Completed Tasks cannot be reopened');
  }
  const update = withoutUserId(data);
  if (Object.hasOwn(data, 'status') && data.status !== 'done') update.completedAt = null;
  const filter = { userId, _id: taskId };
  if (data.status && data.status !== 'done') filter.status = { $ne: 'done' };
  const task = await Task.findOneAndUpdate(
    filter,
    update,
    { returnDocument: 'after', runValidators: true }
  );
  if (!task) throw new ApiError(404, 'Task not found');
  const dueDateChanged = Object.hasOwn(data, 'dueDate')
    && dateValue(existing.dueDate) !== dateValue(data.dueDate);
  const dueTimeChanged = Object.hasOwn(data, 'dueTime')
    && (existing.dueTime || null) !== (data.dueTime || null);
  if (dueDateChanged || dueTimeChanged) {
    await unlinkTaskFromPlans(userId, existing._id);
  }
  return toTaskResponse(task);
};

export const getSubtasks = async (userId, taskId) => {
  await normalizeLegacyTasks(userId);
  const task = await ensureComplexTask(userId, taskId);
  const response = toTaskResponse(task);
  return { subtasks: response.subtasks, progress: response.progress, status: response.status };
};

export const addSubtask = async (userId, taskId, data) => {
  await normalizeLegacyTasks(userId);
  const parent = await ensureComplexTask(userId, taskId);
  if (parent.status === 'done') {
    throw new ApiError(400, 'Subtasks cannot be added to a completed Task');
  }
  const now = new Date();
  const subtask = {
    _id: new mongoose.Types.ObjectId(),
    ...normalizeSubtaskDates(data),
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  const task = await Task.findOneAndUpdate(
    { userId, _id: taskId, taskType: 'complex', status: { $ne: 'done' } },
    updateParentCompletion(
      { $concatArrays: [{ $ifNull: ['$subtasks', []] }, [{ $literal: subtask }]] },
      now
    ),
    { returnDocument: 'after', updatePipeline: true }
  ).lean();
  if (!task) throw new ApiError(404, 'Task not found');
  return toTaskResponse(task);
};

export const updateSubtask = async (userId, taskId, subtaskId, data) => {
  requireValidSubtaskId(subtaskId);
  await normalizeLegacyTasks(userId);
  const parent = await ensureComplexTask(userId, taskId);
  const existingSubtask = parent.subtasks.find((subtask) => String(subtask._id) === String(subtaskId));
  if (!existingSubtask) {
    throw new ApiError(404, 'Subtask not found');
  }
  if (existingSubtask.completed && data.completed === false) {
    throw new ApiError(400, 'Completed subtasks cannot be reopened');
  }

  const now = new Date();
  const fields = { ...normalizeSubtaskDates(data), updatedAt: now };
  if (Object.hasOwn(data, 'completed')) fields.completedAt = data.completed ? now : null;
  const subtasksExpression = {
    $map: {
      input: { $ifNull: ['$subtasks', []] },
      as: 'subtask',
      in: {
        $cond: [
          { $eq: ['$$subtask._id', new mongoose.Types.ObjectId(subtaskId)] },
          { $mergeObjects: ['$$subtask', { $literal: fields }] },
          '$$subtask',
        ],
      },
    },
  };
  const filter = { userId, _id: taskId, taskType: 'complex' };
  if (data.completed === false) {
    filter.subtasks = {
      $elemMatch: {
        _id: new mongoose.Types.ObjectId(subtaskId),
        completed: { $ne: true },
      },
    };
  } else {
    filter['subtasks._id'] = subtaskId;
  }
  const task = await Task.findOneAndUpdate(
    filter,
    updateParentCompletion(subtasksExpression, now),
    { returnDocument: 'after', updatePipeline: true }
  ).lean();
  if (!task) throw new ApiError(404, 'Subtask not found');
  const response = toTaskResponse(task);
  if (response.status === 'done') {
    await awardTaskCompletion(userId, response);
    await awardDayPlanCompletion(userId, response);
  }
  return response;
};

export const deleteSubtask = async (userId, taskId, subtaskId) => {
  requireValidSubtaskId(subtaskId);
  await normalizeLegacyTasks(userId);
  const parent = await ensureComplexTask(userId, taskId);
  if (parent.status === 'done') {
    throw new ApiError(400, 'Subtasks cannot be changed on a completed Task');
  }
  if (!parent.subtasks.some((subtask) => String(subtask._id) === String(subtaskId))) {
    throw new ApiError(404, 'Subtask not found');
  }
  const now = new Date();
  const subtasksExpression = {
    $filter: {
      input: { $ifNull: ['$subtasks', []] },
      as: 'subtask',
      cond: { $ne: ['$$subtask._id', new mongoose.Types.ObjectId(subtaskId)] },
    },
  };
  const task = await Task.findOneAndUpdate(
    {
      userId,
      _id: taskId,
      taskType: 'complex',
      status: { $ne: 'done' },
      'subtasks._id': subtaskId,
    },
    updateParentCompletion(subtasksExpression, now),
    { returnDocument: 'after', updatePipeline: true }
  ).lean();
  if (!task) throw new ApiError(404, 'Subtask not found');
  const response = toTaskResponse(task);
  if (response.status === 'done') {
    await awardTaskCompletion(userId, response);
    await awardDayPlanCompletion(userId, response);
  }
  return response;
};

export const deleteTask = async (userId, taskId) => {
  requireValidTaskId(taskId);
  const task = await Task.findOneAndDelete({ userId, _id: taskId });
  if (!task) throw new ApiError(404, 'Task not found');
  await unlinkTaskFromPlans(userId, task._id);
  return { message: 'Task deleted' };
};
