import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Task } from '../src/modules/tasks/models/task.model.js';
import {
  addSubtask,
  completeTask,
  createTask,
  deleteSubtask,
  getTask,
  getTasks,
  normalizeLegacyTasks,
  updateTask,
  updateSubtask,
} from '../src/modules/tasks/services/taskService.js';
import {
  createSubtaskSchema,
  createTaskSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../src/modules/tasks/validations/task.validator.js';

const withTaskStubs = async (stubs, operation) => {
  const originals = Object.entries(stubs).map(([key]) => [key, Task[key]]);
  for (const [key, value] of Object.entries(stubs)) Task[key] = value;
  try {
    return await operation();
  } finally {
    for (const [key, original] of originals) Task[key] = original;
  }
};

test('task schemas validate types, prevent generic subtask writes, and validate subtask time', () => {
  assert.equal(createTaskSchema.safeParse({ title: 'Simple', taskType: 'normal' }).success, true);
  assert.equal(createTaskSchema.safeParse({ title: 'Plan', taskType: 'complex', subtasks: [{ title: 'Step' }] }).success, true);
  assert.equal(createTaskSchema.safeParse({ title: 'Invalid', taskType: 'nested' }).success, false);
  assert.equal(createTaskSchema.safeParse({ title: 'Bad time', dueTime: '25:30' }).success, false);
  assert.equal(updateTaskSchema.safeParse({ subtasks: [] }).success, false);
  assert.equal(updateTaskSchema.safeParse({ taskType: 'complex' }).success, false);
  assert.equal(createSubtaskSchema.safeParse({ title: 'Step', dueTime: '09:45' }).success, true);
  assert.equal(createSubtaskSchema.safeParse({ title: 'Step', dueTime: '9:45' }).success, false);
  assert.equal(updateSubtaskSchema.safeParse({ completed: true }).success, true);
  assert.equal(updateSubtaskSchema.safeParse({}).success, false);
});

test('task creation defaults to Normal and initializes Complex subtasks incomplete', async () => {
  const userId = new mongoose.Types.ObjectId();
  let created;
  await withTaskStubs({
    create: async (data) => {
      created = data;
      return { ...data, _id: new mongoose.Types.ObjectId(), subtasks: data.subtasks || [] };
    },
  }, async () => {
    const normal = await createTask(userId, { title: 'Read' });
    assert.equal(normal.taskType, 'normal');
    assert.equal(normal.status, 'todo');
    assert.equal('subtasks' in normal, false);

    const complex = await createTask(userId, {
      title: 'Prepare',
      taskType: 'complex',
      subtasks: [{ title: 'Outline', completed: true }],
    });
    assert.equal(created.taskType, 'complex');
    assert.equal(created.subtasks[0].completed, false);
    assert.deepEqual(complex.progress, { completed: 0, total: 1, percentage: 0 });
    assert.equal(complex.status, 'todo');
  });
});

test('model validation prevents Normal Tasks from storing subtasks and empty Complex Tasks from being done', async () => {
  const common = { userId: new mongoose.Types.ObjectId(), title: 'Task' };
  await assert.rejects(
    new Task({
      ...common,
      taskType: 'normal',
      subtasks: [{ title: 'Step' }],
    }).validate(),
    (error) => error.errors.subtasks?.message.includes('cannot contain subtasks')
  );
  await assert.rejects(
    new Task({ ...common, taskType: 'complex', status: 'done' }).validate(),
    (error) => error.errors.status?.message.includes('must match subtask completion')
  );
});

test('Normal Tasks reject embedded subtasks at creation', async () => {
  let created = false;
  await withTaskStubs({
    create: async () => { created = true; },
  }, async () => {
    await assert.rejects(
      createTask(new mongoose.Types.ObjectId(), {
        title: 'Simple',
        taskType: 'normal',
        subtasks: [{ title: 'Not allowed' }],
      }),
      (error) => error.statusCode === 400
    );
    assert.equal(created, false);
  });
});

test('legacy embedded-subtask tasks are normalized as Complex without deleting subtasks', async () => {
  const userId = new mongoose.Types.ObjectId();
  let migration;
  await withTaskStubs({
    updateMany: async (filter, update, options) => { migration = { filter, update, options }; },
  }, async () => {
    await normalizeLegacyTasks(userId);
  });
  assert.deepEqual(migration.filter, { userId, taskType: { $exists: false } });
  assert.deepEqual(migration.options, { timestamps: false, updatePipeline: true });
  assert.equal(migration.update[0].$set.taskType.$cond[1], 'complex');
  assert.equal(migration.update[0].$set.taskType.$cond[2], 'normal');
  assert.ok(migration.update[0].$set.status.$cond);
  assert.ok(migration.update[0].$set.completedAt.$cond);
});

test('task list sorts completed tasks before in-progress and to-do tasks', async () => {
  const userId = new mongoose.Types.ObjectId();
  let sort;
  const query = {
    sort(value) { sort = value; return this; },
    skip() { return this; },
    limit() { return this; },
    lean: async () => [],
  };
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    find: () => query,
  }, async () => {
    await getTasks(userId, { status: 'all' });
  });
  assert.deepEqual(sort, { status: 1, dueDate: 1 });
});

test('Complex Task reads expose calculated progress and derived completion', async () => {
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const task = {
    _id: taskId,
    userId,
    taskType: 'complex',
    title: 'Prepare',
    status: 'done',
    subtasks: [
      { _id: new mongoose.Types.ObjectId(), title: 'One', completed: true },
      { _id: new mongoose.Types.ObjectId(), title: 'Two', completed: false },
      { _id: new mongoose.Types.ObjectId(), title: 'Three', completed: false },
      { _id: new mongoose.Types.ObjectId(), title: 'Four', completed: false },
    ],
    populate() { return this; },
    lean: async () => task,
  };
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: () => task,
  }, async () => {
    const result = await getTask(userId, taskId);
    assert.deepEqual(result.progress, { completed: 1, total: 4, percentage: 25 });
    assert.equal(result.status, 'todo');
    assert.equal(result.completedAt, null);
    assert.equal(result.subtasks.length, 4);
  });
});

test('Complex Task with zero subtasks remains incomplete and fully completed subtasks produce 100%', async () => {
  const userId = new mongoose.Types.ObjectId();
  for (const [subtasks, expectedStatus, expectedProgress] of [
    [[], 'todo', { completed: 0, total: 0, percentage: 0 }],
    [[{ _id: new mongoose.Types.ObjectId(), completed: true }], 'done', { completed: 1, total: 1, percentage: 100 }],
  ]) {
    const task = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      taskType: 'complex',
      status: subtasks.length ? 'todo' : 'done',
      subtasks,
      populate() { return this; },
      lean: async () => task,
    };
    await withTaskStubs({
      updateMany: async () => ({ modifiedCount: 0 }),
      findOne: () => task,
    }, async () => {
      const result = await getTask(userId, task._id);
      assert.equal(result.status, expectedStatus);
      assert.deepEqual(result.progress, expectedProgress);
    });
  }
});

test('Complex Tasks cannot be manually completed or assigned a manual status', async () => {
  const task = {
    _id: new mongoose.Types.ObjectId(),
    taskType: 'complex',
    subtasks: [{ _id: new mongoose.Types.ObjectId(), completed: false }],
    save: async () => { throw new Error('Complex parent must not be saved as manually complete'); },
  };
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async () => task,
  }, async () => {
    await assert.rejects(
      completeTask(new mongoose.Types.ObjectId(), task._id),
      (error) => error.statusCode === 400
    );
    await assert.rejects(
      updateTask(new mongoose.Types.ObjectId(), task._id, { status: 'todo' }),
      (error) => error.statusCode === 400
    );
  });
});

test('completed Normal Tasks cannot be reopened', async () => {
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  let updateAttempted = false;
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async () => ({ _id: taskId, taskType: 'normal', subtasks: [], status: 'done' }),
    findOneAndUpdate: async () => {
      updateAttempted = true;
    },
  }, async () => {
    await assert.rejects(
      updateTask(userId, taskId, { status: 'todo' }),
      (error) => error.statusCode === 400
    );
    assert.equal(updateAttempted, false);
  });
});

test('completed subtasks cannot be reopened', async () => {
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const subtaskId = new mongoose.Types.ObjectId();
  const parent = {
    _id: taskId,
    taskType: 'complex',
    status: 'todo',
    subtasks: [{ _id: subtaskId, title: 'Step', completed: false }],
  };
  const calls = [];
  const findOneAndUpdate = (filter, pipeline, options) => {
    calls.push({ filter, pipeline, options });
    return {
      lean: async () => ({
        ...parent,
        subtasks: [{ _id: subtaskId, title: 'Step', completed: false }],
      }),
    };
  };
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async (filter) => {
      assert.deepEqual(filter, { userId, _id: taskId });
      return parent;
    },
    findOneAndUpdate,
  }, async () => {
    const completed = await updateSubtask(userId, taskId, subtaskId, { completed: true });
    assert.equal(completed.status, 'todo');
    assert.ok(calls[0].filter['subtasks._id'].equals(subtaskId));
    assert.equal(calls[0].filter.userId, userId);
    assert.equal(calls[0].filter._id, taskId);
    assert.equal(calls[0].filter.taskType, 'complex');
    assert.deepEqual(calls[0].options, { returnDocument: 'after', updatePipeline: true });
    const setFields = calls[0].pipeline[0].$set.subtasks.$map.in.$cond[1].$mergeObjects[1].$literal;
    assert.equal(setFields.completed, true);
    assert.ok(setFields.completedAt instanceof Date);

    parent.subtasks[0].completed = true;
    await assert.rejects(
      updateSubtask(userId, taskId, subtaskId, { completed: false }),
      (error) => error.statusCode === 400
    );
    assert.equal(calls.length, 1);
  });
});

test('completed Complex Tasks cannot gain or lose subtasks', async () => {
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const subtaskId = new mongoose.Types.ObjectId();
  const parent = {
    _id: taskId,
    taskType: 'complex',
    status: 'done',
    subtasks: [{ _id: subtaskId, title: 'Done', completed: true }],
  };
  let updateAttempted = false;
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async () => parent,
    findOneAndUpdate: async () => { updateAttempted = true; },
  }, async () => {
    await assert.rejects(
      addSubtask(userId, taskId, { title: 'New step' }),
      (error) => error.statusCode === 400
    );
    await assert.rejects(
      deleteSubtask(userId, taskId, subtaskId),
      (error) => error.statusCode === 400
    );
    assert.equal(updateAttempted, false);
  });
});

test('adding or deleting a subtask uses one atomic parent update and recalculates completion', async () => {
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();
  const subtaskId = new mongoose.Types.ObjectId();
  const remainingSubtaskId = new mongoose.Types.ObjectId();
  const parent = {
    _id: taskId,
    taskType: 'complex',
    status: 'todo',
    subtasks: [{ _id: subtaskId, title: 'Old', completed: true }],
  };
  const calls = [];
  const findOneAndUpdate = (filter, pipeline, options) => {
    calls.push({ filter, pipeline, options });
    const updated = calls.length === 1
      ? {
          _id: taskId,
          taskType: 'complex',
          status: 'todo',
          subtasks: [
            { _id: subtaskId, title: 'Old', completed: true },
            { _id: remainingSubtaskId, title: 'New', completed: false },
          ],
        }
      : {
          _id: taskId,
          taskType: 'complex',
          status: 'todo',
          subtasks: [{ _id: remainingSubtaskId, title: 'New', completed: false }],
        };
    return { lean: async () => updated };
  };
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async () => parent,
    findOneAndUpdate,
  }, async () => {
    const added = await addSubtask(userId, taskId, { title: 'New' });
    assert.deepEqual(added.progress, { completed: 1, total: 2, percentage: 50 });
    assert.deepEqual(calls[0].options, { returnDocument: 'after', updatePipeline: true });
    assert.equal(calls[0].pipeline[0].$set.subtasks.$concatArrays.length, 2);
    assert.equal(calls[0].pipeline[1].$set.status.$cond[0].$and[0].$gt[1], 0);

    const deleted = await deleteSubtask(userId, taskId, subtaskId);
    assert.equal(deleted.progress.total, 1);
    assert.equal(deleted.status, 'todo');
    assert.ok(calls[1].pipeline[0].$set.subtasks.$filter);
    assert.ok(calls[1].filter['subtasks._id'].equals(subtaskId));
    assert.deepEqual(calls[1].options, { returnDocument: 'after', updatePipeline: true });
  });
});

test('subtask operations cannot target a task owned by another user', async () => {
  let parentUpdateAttempted = false;
  const originalUpdateMany = Task.updateMany;
  const originalFindOne = Task.findOne;
  const originalFindOneAndUpdate = Task.findOneAndUpdate;
  Task.updateMany = async () => ({ modifiedCount: 0 });
  Task.findOne = async (filter) => {
    assert.ok(filter.userId);
    return null;
  };
  Task.findOneAndUpdate = async () => { parentUpdateAttempted = true; };
  try {
    await assert.rejects(
      addSubtask(new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), { title: 'Step' }),
      (error) => error.statusCode === 404
    );
    assert.equal(parentUpdateAttempted, false);
  } finally {
    Task.updateMany = originalUpdateMany;
    Task.findOne = originalFindOne;
    Task.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('subtasks cannot be added to a Normal Task and invalid IDs fail explicitly', async () => {
  const normalTask = {
    _id: new mongoose.Types.ObjectId(),
    taskType: 'normal',
    status: 'todo',
    subtasks: [],
  };
  let parentUpdateAttempted = false;
  await withTaskStubs({
    updateMany: async () => ({ modifiedCount: 0 }),
    findOne: async () => normalTask,
    findOneAndUpdate: async () => { parentUpdateAttempted = true; },
  }, async () => {
    await assert.rejects(
      addSubtask(new mongoose.Types.ObjectId(), normalTask._id, { title: 'Step' }),
      (error) => error.statusCode === 400
    );
    await assert.rejects(
      addSubtask(new mongoose.Types.ObjectId(), 'invalid-id', { title: 'Step' }),
      (error) => error.statusCode === 400
    );
    assert.equal(parentUpdateAttempted, false);
  });
});
