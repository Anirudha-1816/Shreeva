import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Quest } from '../src/modules/quests/models/quest.model.js';
import { Task } from '../src/modules/tasks/models/task.model.js';
import { getTodaysQuests } from '../src/modules/quests/services/questService.js';

test('daily quest generation creates documents valid for the Quest model', async () => {
  const originals = {
    taskUpdateMany: Task.updateMany,
    deleteMany: Quest.deleteMany,
    countDocuments: Quest.countDocuments,
    insertMany: Quest.insertMany,
    find: Quest.find,
  };
  let insertedQuests = [];

  Task.updateMany = async () => ({ modifiedCount: 0 });
  Quest.deleteMany = async () => ({});
  Quest.countDocuments = async () => 0;
  Quest.insertMany = async (documents) => {
    insertedQuests = documents;
    return documents;
  };
  Quest.find = () => ({ sort: async () => insertedQuests });

  try {
    await getTodaysQuests(new mongoose.Types.ObjectId(), ['tasks', 'habits', 'food']);

    assert.ok(insertedQuests.length > 0);
    for (const quest of insertedQuests) {
      assert.equal(typeof quest.questKey, 'string');
      assert.equal(Object.hasOwn(quest, 'key'), false);
      await assert.doesNotReject(async () => new Quest(quest).validate());
    }
  } finally {
    Task.updateMany = originals.taskUpdateMany;
    Quest.deleteMany = originals.deleteMany;
    Quest.countDocuments = originals.countDocuments;
    Quest.insertMany = originals.insertMany;
    Quest.find = originals.find;
  }
});
