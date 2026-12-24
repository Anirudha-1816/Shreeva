import test from 'node:test';
import assert from 'node:assert/strict';
import { UserXp } from '../src/modules/gamification/models/userXp.model.js';
import { XpEvent } from '../src/modules/gamification/models/xpEvent.model.js';
import { recordXp } from '../src/modules/gamification/services/xpService.js';

test('XP update increments numeric totals and sets last active date', async () => {
  const originals = {
    findOne: XpEvent.findOne,
    aggregate: XpEvent.aggregate,
    create: XpEvent.create,
    findOneAndUpdate: UserXp.findOneAndUpdate,
  };
  let update;

  XpEvent.findOne = async () => null;
  XpEvent.aggregate = async () => [];
  XpEvent.create = async () => ({});
  UserXp.findOneAndUpdate = async (_filter, updateDocument) => {
    update = updateDocument;
    return { totalXp: 10, level: 1 };
  };

  try {
    await recordXp('507f1f77bcf86cd799439011', 'TEST', 10, 'test-reference');
    assert.deepEqual(update.$inc, { totalXp: 10 });
    assert.ok(update.$set.lastActiveDate instanceof Date);
  } finally {
    XpEvent.findOne = originals.findOne;
    XpEvent.aggregate = originals.aggregate;
    XpEvent.create = originals.create;
    UserXp.findOneAndUpdate = originals.findOneAndUpdate;
  }
});

test('concurrent duplicate XP references are idempotent', async () => {
  const originals = {
    findOne: XpEvent.findOne,
    aggregate: XpEvent.aggregate,
    create: XpEvent.create,
    findOneAndUpdate: UserXp.findOneAndUpdate,
  };
  let event = null;
  let initialReadCount = 0;
  let releaseInitialReads;
  let updates = 0;
  let creates = 0;
  const bothInitialReads = new Promise((resolve) => {
    releaseInitialReads = resolve;
  });

  XpEvent.findOne = async () => {
    if (initialReadCount < 2) {
      initialReadCount += 1;
      if (initialReadCount === 2) releaseInitialReads();
      await bothInitialReads;
      return null;
    }
    return event;
  };
  XpEvent.aggregate = async () => (event ? [{ total: event.amount }] : []);
  XpEvent.create = async (data) => {
    creates += 1;
    if (event) {
      const error = new Error('Duplicate XP event');
      error.code = 11000;
      throw error;
    }
    event = data;
    return data;
  };
  UserXp.findOneAndUpdate = async () => {
    updates += 1;
    return { totalXp: 10, level: 1 };
  };

  try {
    const results = await Promise.all([
      recordXp('507f1f77bcf86cd799439011', 'TEST', 10, 'same-reference'),
      recordXp('507f1f77bcf86cd799439011', 'TEST', 10, 'same-reference'),
    ]);

    assert.deepEqual(results.map((result) => result.xpAdded).sort(), [0, 10]);
    assert.equal(results.filter((result) => result.alreadyRecorded).length, 1);
    assert.equal(creates, 2);
    assert.equal(updates, 1);
  } finally {
    XpEvent.findOne = originals.findOne;
    XpEvent.aggregate = originals.aggregate;
    XpEvent.create = originals.create;
    UserXp.findOneAndUpdate = originals.findOneAndUpdate;
  }
});
