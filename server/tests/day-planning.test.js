import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { DayPlan, DayPlanTemplate } from '../src/modules/dayPlanning/models/dayPlan.model.js';
import {
  awardDayPlanCompletion,
  createTemplate,
  unlinkTaskFromPlans,
} from '../src/modules/dayPlanning/services/dayPlanService.js';
import {
  assignDayPlanTaskSchema,
  createDayPlanSchema,
  createDayPlanTemplateSchema,
} from '../src/modules/dayPlanning/validations/dayPlan.validator.js';
import { Task } from '../src/modules/tasks/models/task.model.js';
import {
  completeTask,
  getSchedulableTasks,
} from '../src/modules/tasks/services/taskService.js';
import { UserXp } from '../src/modules/gamification/models/userXp.model.js';
import { XpEvent } from '../src/modules/gamification/models/xpEvent.model.js';

test('day-plan schemas validate local date keys, timezone, block ranges, and task clearing', () => {
  const template = {
    name: 'On day',
    blocks: [
      { title: 'Focus', startTime: '08:00', endTime: '10:00' },
      { title: 'Errands', startTime: '10:30', endTime: '11:30' },
    ],
  };
  assert.equal(createDayPlanTemplateSchema.safeParse(template).success, true);
  assert.equal(createDayPlanTemplateSchema.safeParse({
    ...template,
    blocks: [
      { title: 'Overlap one', startTime: '08:00', endTime: '10:00' },
      { title: 'Overlap two', startTime: '09:59', endTime: '11:00' },
    ],
  }).success, false);

  const plan = {
    dateKey: '2026-03-09',
    timeZone: 'Asia/Kolkata',
    templateId: '507f1f77bcf86cd799439011',
  };
  assert.equal(createDayPlanSchema.safeParse(plan).success, true);
  assert.equal(createDayPlanSchema.safeParse({ ...plan, dateKey: '2026-02-30' }).success, false);
  assert.equal(createDayPlanSchema.safeParse({ ...plan, timeZone: 'not/a-timezone' }).success, false);
  assert.equal(assignDayPlanTaskSchema.safeParse({ taskId: null }).success, true);
  assert.equal(assignDayPlanTaskSchema.safeParse({ taskId: 'not-an-id' }).success, false);
});

test('template creation scopes duplicate-name checks to the owning user', async () => {
  const originals = {
    exists: DayPlanTemplate.exists,
    create: DayPlanTemplate.create,
  };
  const userId = new mongoose.Types.ObjectId();
  let duplicateFilter;
  let createdTemplate;
  DayPlanTemplate.exists = async (filter) => {
    duplicateFilter = filter;
    return null;
  };
  DayPlanTemplate.create = async (data) => {
    createdTemplate = data;
    return data;
  };

  try {
    const data = {
      name: 'Off day',
      blocks: [{ title: 'Reset', startTime: '09:00', endTime: '10:00' }],
    };
    await createTemplate(userId, data);
    assert.deepEqual(duplicateFilter, { userId, name: data.name });
    assert.equal(createdTemplate.userId, userId);

    await assert.rejects(
      createTemplate(userId, {
        ...data,
        blocks: [{ title: 'Overlap', startTime: '09:00', endTime: '09:00' }],
      }),
      (error) => error.statusCode === 400
    );
  } finally {
    DayPlanTemplate.exists = originals.exists;
    DayPlanTemplate.create = originals.create;
  }
});

test('task picker returns a bounded owner-scoped list and treats search as literal text', async () => {
  const originals = { updateMany: Task.updateMany, find: Task.find };
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  let pickerFilter;
  Task.updateMany = async () => ({ modifiedCount: 0 });
  Task.find = (filter) => {
    pickerFilter = filter;
    return {
      select() { return this; },
      sort() { return this; },
      limit(value) {
        assert.equal(value, 100);
        return this;
      },
      lean: async () => [{ _id: taskId, taskType: 'normal', title: 'Review work.+ notes', status: 'todo' }],
    };
  };

  try {
    const tasks = await getSchedulableTasks(userId, 'work.+');
    assert.equal(pickerFilter.userId, userId);
    assert.deepEqual(pickerFilter.status, { $ne: 'done' });
    assert.deepEqual(pickerFilter.title, { $regex: 'work\\.\\+', $options: 'i' });
    assert.equal(tasks[0]._id, taskId);
  } finally {
    Task.updateMany = originals.updateMany;
    Task.find = originals.find;
  }
});

test('unlinked plan references are scoped to the task owner and exact task ID', async () => {
  const originalUpdateMany = DayPlan.updateMany;
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  let updateCall;
  DayPlan.updateMany = async (...args) => { updateCall = args; };

  try {
    await unlinkTaskFromPlans(userId, taskId);
    assert.deepEqual(updateCall[0], { userId, 'blocks.taskId': taskId });
    assert.deepEqual(updateCall[1], { $set: { 'blocks.$[block].taskId': null } });
    assert.deepEqual(updateCall[2], { arrayFilters: [{ 'block.taskId': taskId }] });
  } finally {
    DayPlan.updateMany = originalUpdateMany;
  }
});

test('retrying completion on a done task rechecks its plan bonus', async () => {
  const originals = {
    taskUpdateMany: Task.updateMany,
    taskFindOne: Task.findOne,
    dayPlanFindOne: DayPlan.findOne,
  };
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const task = {
    _id: taskId,
    userId,
    taskType: 'normal',
    status: 'done',
    dueDate: new Date('2026-03-09T00:00:00.000Z'),
  };
  let planFilter;
  Task.updateMany = async () => ({ modifiedCount: 0 });
  Task.findOne = async () => task;
  DayPlan.findOne = (filter) => {
    planFilter = filter;
    return { lean: async () => null };
  };

  try {
    const result = await completeTask(userId, taskId);
    assert.equal(result.alreadyCompleted, true);
    assert.equal(planFilter.userId, userId);
    assert.equal(planFilter.dateKey, '2026-03-09');
    assert.equal(planFilter['blocks.taskId'], taskId);
  } finally {
    Task.updateMany = originals.taskUpdateMany;
    Task.findOne = originals.taskFindOne;
    DayPlan.findOne = originals.dayPlanFindOne;
  }
});

test('completing every assigned task awards one owner-scoped 20 XP day-plan bonus', async () => {
  const originals = {
    dayPlanFindOne: DayPlan.findOne,
    taskFind: Task.find,
    eventFindOne: XpEvent.findOne,
    eventAggregate: XpEvent.aggregate,
    eventCreate: XpEvent.create,
    xpFindOneAndUpdate: UserXp.findOneAndUpdate,
  };
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const planId = new mongoose.Types.ObjectId();
  const eventIds = [taskId, new mongoose.Types.ObjectId()];
  let planFilter;
  let taskFilter;
  let createdEvent = null;
  DayPlan.findOne = (filter) => {
    planFilter = filter;
    return { lean: async () => ({ _id: planId, blocks: [{ taskId: eventIds[0] }, { taskId: eventIds[1] }] }) };
  };
  Task.find = (filter) => {
    taskFilter = filter;
    return {
      select() { return this; },
      lean: async () => [{ status: 'done' }, { status: 'done' }],
    };
  };
  XpEvent.findOne = async (_filter) => createdEvent;
  XpEvent.aggregate = async () => [];
  XpEvent.create = async (event) => {
    createdEvent = event;
    return event;
  };
  UserXp.findOneAndUpdate = async () => ({ totalXp: 20, level: 0 });

  try {
    const task = { _id: taskId, status: 'done', dueDate: new Date('2026-03-09T00:00:00.000Z') };
    const first = await awardDayPlanCompletion(userId, task);
    const second = await awardDayPlanCompletion(userId, task);

    assert.equal(planFilter.userId, userId);
    assert.equal(planFilter.dateKey, '2026-03-09');
    assert.deepEqual(taskFilter.userId, userId);
    assert.deepEqual(taskFilter._id.$in.map(String), eventIds.map(String));
    assert.equal(first.xpAdded, 20);
    assert.equal(createdEvent.action, 'COMPLETE_DAY_PLAN');
    assert.equal(createdEvent.referenceId, `day-plan-${planId}`);
    assert.equal(second.xpAdded, 0);
    assert.equal(second.alreadyRecorded, true);
  } finally {
    DayPlan.findOne = originals.dayPlanFindOne;
    Task.find = originals.taskFind;
    XpEvent.findOne = originals.eventFindOne;
    XpEvent.aggregate = originals.eventAggregate;
    XpEvent.create = originals.eventCreate;
    UserXp.findOneAndUpdate = originals.xpFindOneAndUpdate;
  }
});

test('day-plan bonus is withheld while any assigned task is unfinished', async () => {
  const originals = {
    dayPlanFindOne: DayPlan.findOne,
    taskFind: Task.find,
    eventFindOne: XpEvent.findOne,
  };
  let xpLookupCount = 0;
  DayPlan.findOne = () => ({
    lean: async () => ({ _id: new mongoose.Types.ObjectId(), blocks: [{ taskId: new mongoose.Types.ObjectId() }] }),
  });
  Task.find = () => ({
    select() { return this; },
    lean: async () => [{ status: 'todo' }],
  });
  XpEvent.findOne = async () => { xpLookupCount += 1; return null; };

  try {
    const reward = await awardDayPlanCompletion(
      new mongoose.Types.ObjectId(),
      { _id: new mongoose.Types.ObjectId(), status: 'done', dueDate: new Date('2026-03-09T00:00:00.000Z') }
    );
    assert.equal(reward, null);
    assert.equal(xpLookupCount, 0);
  } finally {
    DayPlan.findOne = originals.dayPlanFindOne;
    Task.find = originals.taskFind;
    XpEvent.findOne = originals.eventFindOne;
  }
});

test('unassigned day-plan blocks are excluded when checking completed tasks', async () => {
  const originals = {
    dayPlanFindOne: DayPlan.findOne,
    taskFind: Task.find,
  };
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  let taskFilter;
  DayPlan.findOne = () => ({
    lean: async () => ({
      _id: new mongoose.Types.ObjectId(),
      blocks: [{ taskId }, { taskId: null }],
    }),
  });
  Task.find = (filter) => {
    taskFilter = filter;
    return {
      select() { return this; },
      lean: async () => [{ status: 'todo' }],
    };
  };

  try {
    const reward = await awardDayPlanCompletion(userId, {
      _id: taskId,
      status: 'done',
      dueDate: new Date('2026-03-09T00:00:00.000Z'),
    });

    assert.deepEqual(taskFilter._id.$in.map(String), [String(taskId)]);
    assert.equal(reward, null);
  } finally {
    DayPlan.findOne = originals.dayPlanFindOne;
    Task.find = originals.taskFind;
  }
});
