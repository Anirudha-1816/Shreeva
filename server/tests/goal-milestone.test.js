import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Goal } from '../src/modules/goals/models/goal.model.js';
import { addMilestone } from '../src/modules/goals/services/goalService.js';

test('adding a milestone only updates a goal owned by the user', async () => {
  const originalFindOne = Goal.findOne;
  const userId = new mongoose.Types.ObjectId();
  const goalId = new mongoose.Types.ObjectId();
  const milestones = [];
  let filter;
  let saved = false;
  const goal = {
    milestones,
    save: async () => {
      saved = true;
    },
  };
  Goal.findOne = async (query) => {
    filter = query;
    return goal;
  };

  try {
    const result = await addMilestone(userId, goalId, { title: 'Run a 5K' });
    assert.deepEqual(filter, { userId, _id: goalId });
    assert.deepEqual(milestones, [{ title: 'Run a 5K' }]);
    assert.equal(result.goal, goal);
    assert.equal(result.milestone.title, 'Run a 5K');
    assert.equal(saved, true);
  } finally {
    Goal.findOne = originalFindOne;
  }
});

test('adding a milestone to another user’s goal returns not found', async () => {
  const originalFindOne = Goal.findOne;
  Goal.findOne = async () => null;
  try {
    await assert.rejects(
      addMilestone(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), { title: 'Run' }),
      (error) => error.statusCode === 404 && error.message === 'Goal not found'
    );
  } finally {
    Goal.findOne = originalFindOne;
  }
});
