import { Goal } from '../models/goal.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { withoutUserId } from '../../../utils/withoutUserId.js';

export const createGoal = async (userId, data) => {
  await validateTaskOwnership(userId, data.taskIds);
  const goal = await Goal.create({ ...data, userId });
  return goal;
};

export const getGoals = async (userId, status) => {
  const filter = status ? { userId, status } : { userId };
  const goals = await Goal.find(filter).sort({ createdAt: -1 }).populate('milestones');
  return goals;
};

export const getGoal = async (userId, goalId) => {
  const goal = await Goal.findOne({ userId, _id: goalId }).populate('milestones');
  if (!goal) throw new ApiError(404, 'Goal not found');
  return goal;
};

export const updateGoal = async (userId, goalId, data) => {
  if (data.taskIds !== undefined) {
    await validateTaskOwnership(userId, data.taskIds);
  }
  const goal = await Goal.findOneAndUpdate(
    { userId, _id: goalId },
    withoutUserId(data),
    { returnDocument: 'after', runValidators: true }
  );
  if (!goal) throw new ApiError(404, 'Goal not found');
  return goal;
};

export const addMilestone = async (userId, goalId, data) => {
  const goal = await Goal.findOne({ userId, _id: goalId });
  if (!goal) throw new ApiError(404, 'Goal not found');

  goal.milestones.push(data);
  await goal.save();

  return {
    goal,
    milestone: goal.milestones[goal.milestones.length - 1],
  };
};

const validateTaskOwnership = async (userId, taskIds = []) => {
  const uniqueTaskIds = [...new Set(taskIds.map((id) => id.toString()))];
  if (uniqueTaskIds.length === 0) return;

  const ownedCount = await Task.countDocuments({ userId, _id: { $in: uniqueTaskIds } });
  if (ownedCount !== uniqueTaskIds.length) {
    throw new ApiError(404, 'One or more tasks not found');
  }
};

export const completeMilestone = async (userId, goalId, milestoneId) => {
  const goal = await Goal.findOne({ userId, _id: goalId });
  if (!goal) throw new ApiError(404, 'Goal not found');

  const milestone = goal.milestones.id(milestoneId);
  if (!milestone) throw new ApiError(404, 'Milestone not found');

  milestone.isCompleted = true;
  milestone.completedAt = new Date();
  await goal.save();

  // Update progress
  const completedCount = goal.milestones.filter(m => m.isCompleted).length;
  goal.progress = (completedCount / goal.milestones.length) * 100;
  await goal.save();

  // Award XP for milestone
  await recordXp(
    userId,
    'MILESTONE_ACHIEVED',
    30,
    `milestone-${milestoneId}`
  );

  // Check for goal achievement
  if (goal.milestones.every(m => m.isCompleted)) {
    await recordXp(
      userId,
      'ACHIEVE_GOAL',
      100,
      `goal-${goalId}`
    );
    goal.status = 'achieved';
    await goal.save();
  }

  return { goal, milestone };
};

export const completeGoal = async (userId, goalId) => {
  const goal = await Goal.findOne({ userId, _id: goalId });
  if (!goal) throw new ApiError(404, 'Goal not found');

  goal.status = 'achieved';
  goal.progress = 100;
  goal.milestones.forEach(m => {
    m.isCompleted = true;
    m.completedAt = new Date();
  });
  await goal.save();

  // Award XP
  await recordXp(
    userId,
    'ACHIEVE_GOAL',
    100,
    `goal-${goalId}`
  );

  return goal;
};

export const deleteGoal = async (userId, goalId) => {
  const goal = await Goal.findOneAndDelete({ userId, _id: goalId });
  if (!goal) throw new ApiError(404, 'Goal not found');
  return { message: 'Goal deleted' };
};