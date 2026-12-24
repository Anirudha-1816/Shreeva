import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { BodyMetric } from '../src/modules/fitness/models/exercise.model.js';
import { updateBodyMetric } from '../src/modules/fitness/services/fitnessService.js';

test('body metric edits are scoped to the owner and ignore client userId', async () => {
  const originalUpdate = BodyMetric.findOneAndUpdate;
  const userId = new mongoose.Types.ObjectId();
  const metricId = new mongoose.Types.ObjectId();
  let filter;
  let update;
  let options;
  const metric = { _id: metricId, userId, weight: 72 };
  BodyMetric.findOneAndUpdate = async (query, data, config) => {
    filter = query;
    update = data;
    options = config;
    return metric;
  };

  try {
    const result = await updateBodyMetric(userId, metricId, {
      userId: new mongoose.Types.ObjectId(),
      weight: 72,
      notes: 'Updated',
    });
    assert.deepEqual(filter, { userId, _id: metricId });
    assert.deepEqual(update, { weight: 72, notes: 'Updated' });
    assert.equal(options.runValidators, true);
    assert.equal(result, metric);
  } finally {
    BodyMetric.findOneAndUpdate = originalUpdate;
  }
});

test('body metric edits cannot change another user’s record', async () => {
  const originalUpdate = BodyMetric.findOneAndUpdate;
  let filter;
  BodyMetric.findOneAndUpdate = async (query) => {
    filter = query;
    return null;
  };

  try {
    await assert.rejects(
      updateBodyMetric(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), { weight: 72 }),
      (error) => error.statusCode === 404 && error.message === 'Body metric not found.'
    );
    assert.ok(filter.userId);
    assert.ok(filter._id);
  } finally {
    BodyMetric.findOneAndUpdate = originalUpdate;
  }
});
