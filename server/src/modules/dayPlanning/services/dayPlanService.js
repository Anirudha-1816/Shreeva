import mongoose from 'mongoose';
import { ApiError } from '../../../utils/ApiError.js';
import { Task } from '../../tasks/models/task.model.js';
import { awardXp } from '../../gamification/services/xpService.js';
import { DayPlan, DayPlanTemplate } from '../models/dayPlan.model.js';

const minutesOfDay = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const validateBlocks = (blocks) => {
  const ordered = [...blocks].sort((first, second) => first.startTime.localeCompare(second.startTime));
  if (ordered.some((block, index) => (
    minutesOfDay(block.startTime) >= minutesOfDay(block.endTime)
    || (index > 0 && minutesOfDay(ordered[index - 1].endTime) > minutesOfDay(block.startTime))
  ))) {
    throw new ApiError(400, 'Time blocks must have a valid duration and cannot overlap');
  }
};

const populatePlanTasks = (query, userId) => query.populate({
  path: 'blocks.taskId',
  match: { userId },
  select: 'title status taskType priority dueDate dueTime',
});

export const getTemplates = (userId) => (
  DayPlanTemplate.find({ userId }).sort({ name: 1 }).lean()
);

export const createTemplate = async (userId, data) => {
  validateBlocks(data.blocks);
  const exists = await DayPlanTemplate.exists({ userId, name: data.name });
  if (exists) throw new ApiError(409, 'A day template with this name already exists');
  return DayPlanTemplate.create({ ...data, userId });
};

export const updateTemplate = async (userId, templateId, data) => {
  validateBlocks(data.blocks);
  const duplicate = await DayPlanTemplate.exists({
    userId,
    name: data.name,
    _id: { $ne: templateId },
  });
  if (duplicate) throw new ApiError(409, 'A day template with this name already exists');
  const template = await DayPlanTemplate.findOneAndUpdate(
    { _id: templateId, userId },
    { $set: data },
    { returnDocument: 'after', runValidators: true }
  );
  if (!template) throw new ApiError(404, 'Day template not found');
  return template;
};

export const updateTemplateBlockDescription = async (userId, templateId, blockIndex, description) => {
  const template = await DayPlanTemplate.findOne({ _id: templateId, userId });
  if (!template) throw new ApiError(404, 'Day template not found');
  if (!Number.isInteger(blockIndex) || blockIndex < 0 || blockIndex >= template.blocks.length) {
    throw new ApiError(404, 'Time block not found');
  }
  template.blocks[blockIndex].description = description;
  template.markModified('blocks');
  await template.save();
  return template;
};

export const deleteTemplate = async (userId, templateId) => {
  const template = await DayPlanTemplate.findOneAndDelete({ _id: templateId, userId });
  if (!template) throw new ApiError(404, 'Day template not found');
  await DayPlan.updateMany(
    { userId, templateId },
    { $set: { templateId: null } }
  );
  return { message: 'Day template deleted' };
};

export const getDayPlan = async (userId, dateKey) => {
  const plan = await populatePlanTasks(
    DayPlan.findOne({ userId, dateKey }),
    userId
  ).lean();
  if (!plan) return null;
  const tasks = plan.blocks.map((block) => block.taskId).filter(Boolean);
  const completedTasks = tasks.filter((task) => task.status === 'done').length;
  return {
    ...plan,
    progress: {
      completed: completedTasks,
      total: tasks.length,
      percentage: tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0,
      complete: tasks.length > 0 && completedTasks === tasks.length,
    },
  };
};

export const updateDayPlanBlockDescription = async (userId, dateKey, blockIndex, description) => {
  const plan = await DayPlan.findOne({ userId, dateKey });
  if (!plan) throw new ApiError(404, 'Day plan not found');
  if (!Number.isInteger(blockIndex) || blockIndex < 0 || blockIndex >= plan.blocks.length) {
    throw new ApiError(404, 'Time block not found');
  }
  plan.blocks[blockIndex].description = description;
  plan.markModified('blocks');
  await plan.save();
  return getDayPlan(userId, dateKey);
};

export const createDayPlan = async (userId, { dateKey, timeZone, templateId }) => {
  const template = await DayPlanTemplate.findOne({ _id: templateId, userId }).lean();
  if (!template) throw new ApiError(404, 'Day template not found');
  const exists = await DayPlan.exists({ userId, dateKey });
  if (exists) throw new ApiError(409, 'A day plan already exists for this date');
  try {
    const plan = await DayPlan.create({
      userId,
      dateKey,
      timeZone,
      templateId: template._id,
      templateNameSnapshot: template.name,
      blocks: template.blocks.map((block) => ({
        title: block.title,
        startTime: block.startTime,
        endTime: block.endTime,
        ...(block.description ? { description: block.description } : {}),
        taskId: null,
      })),
    });
    return getDayPlan(userId, plan.dateKey);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'A day plan already exists for this date');
    }
    throw error;
  }
};

export const assignTaskToBlock = async (userId, dateKey, blockIndex, taskId) => {
  const session = await mongoose.startSession();
  try {
    let updatedPlan;
    await session.withTransaction(async () => {
      const plan = await DayPlan.findOne({ userId, dateKey }).session(session);
      if (!plan) throw new ApiError(404, 'Day plan not found');
      if (!Number.isInteger(blockIndex) || blockIndex < 0 || blockIndex >= plan.blocks.length) {
        throw new ApiError(404, 'Time block not found');
      }

      const block = plan.blocks[blockIndex];
      if (taskId) {
        const task = await Task.findOne({
          _id: taskId,
          userId,
          status: { $ne: 'done' },
        }).session(session);
        if (!task) throw new ApiError(404, 'Open task not found');
        await DayPlan.updateMany(
          { userId, 'blocks.taskId': task._id },
          { $set: { 'blocks.$[block].taskId': null } },
          {
            arrayFilters: [{ 'block.taskId': task._id }],
            session,
          }
        );
        const dueDate = new Date(`${dateKey}T00:00:00.000Z`);
        const scheduledTask = await Task.findOneAndUpdate(
          { _id: task._id, userId, status: { $ne: 'done' } },
          { $set: { dueDate, dueTime: block.startTime } },
          { returnDocument: 'after', runValidators: true, session }
        );
        if (!scheduledTask) throw new ApiError(409, 'Task could not be scheduled');
      }

      plan.blocks[blockIndex].taskId = taskId || null;
      await plan.save({ session });
      updatedPlan = plan;
    });
    return getDayPlan(userId, updatedPlan.dateKey);
  } finally {
    await session.endSession();
  }
};

export const unlinkTaskFromPlans = async (userId, taskId) => {
  await DayPlan.updateMany(
    { userId, 'blocks.taskId': taskId },
    { $set: { 'blocks.$[block].taskId': null } },
    { arrayFilters: [{ 'block.taskId': taskId }] }
  );
};

export const awardDayPlanCompletion = async (userId, task) => {
  if (!task?.dueDate || task.status !== 'done') return null;
  const dateKey = new Date(task.dueDate).toISOString().slice(0, 10);
  const plan = await DayPlan.findOne({
    userId,
    dateKey,
    'blocks.taskId': task._id,
  }).lean();
  if (!plan) return null;

  const taskIds = [...new Set(
    plan.blocks
      .filter((block) => block.taskId != null)
      .map((block) => String(block.taskId))
  )];
  if (!taskIds.length) return null;
  const tasks = await Task.find({
    userId,
    _id: { $in: taskIds },
  }).select('status').lean();
  if (tasks.length !== taskIds.length || tasks.some((item) => item.status !== 'done')) return null;

  return awardXp(userId, 'COMPLETE_DAY_PLAN', `day-plan-${plan._id}`);
};

