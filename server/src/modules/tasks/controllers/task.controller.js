import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import * as taskService from '../services/taskService.js';

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.user._id, req.body);
  res.status(201).json({ success: true, data: task });
});

export const getTasks = asyncHandler(async (req, res) => {
  const { status, tag, view = 'today', page = 1, limit = 20 } = req.query;
  const result = await taskService.getTasks(req.user._id, { status, tag, view, page: Number(page), limit: Number(limit) });
  res.json({ success: true, data: result });
});

export const getTodayTasks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const tasks = await taskService.getTodayTasks(req.user._id, Number(page), Number(limit));
  res.json({ success: true, data: tasks });
});

export const getOverdueTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.getOverdueTasks(req.user._id);
  res.json({ success: true, data: tasks });
});

export const getSchedulableTasks = asyncHandler(async (req, res) => {
  const search = req.query.search ?? '';
  if (typeof search !== 'string' || search.length > 100) {
    throw new ApiError(400, 'Task search must be a string of 100 characters or fewer');
  }
  const tasks = await taskService.getSchedulableTasks(req.user._id, search);
  res.json({ success: true, data: tasks });
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(req.user._id, req.params.id);
  res.json({ success: true, data: task });
});

export const completeTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await taskService.completeTask(req.user._id, id);
  res.json({ success: true, data: result });
});

export const getSubtasks = asyncHandler(async (req, res) => {
  const subtasks = await taskService.getSubtasks(req.user._id, req.params.id);
  res.json({ success: true, data: subtasks });
});

export const addSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.addSubtask(req.user._id, req.params.id, req.body);
  res.status(201).json({ success: true, data: task });
});

export const updateSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.updateSubtask(
    req.user._id,
    req.params.id,
    req.params.subtaskId,
    req.body
  );
  res.json({ success: true, data: task });
});

export const deleteSubtask = asyncHandler(async (req, res) => {
  const task = await taskService.deleteSubtask(req.user._id, req.params.id, req.params.subtaskId);
  res.json({ success: true, data: task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const task = await taskService.updateTask(req.user._id, id, req.body);
  res.json({ success: true, data: task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await taskService.deleteTask(req.user._id, id);
  res.json({ success: true, data: result });
});