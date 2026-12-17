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
