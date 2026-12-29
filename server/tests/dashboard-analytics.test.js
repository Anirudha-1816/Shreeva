import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  BodyMetric,
  WorkoutLog,
} from '../src/modules/fitness/models/exercise.model.js';
import { Transaction } from '../src/modules/finance/models/transaction.model.js';
import { JournalEntry } from '../src/modules/journal/models/journal.model.js';
import { Note } from '../src/modules/notes/models/note.model.js';
import { Quest } from '../src/modules/quests/models/quest.model.js';
import { HabitLog } from '../src/modules/habits/models/habitLog.model.js';
import { SavingsGoal } from '../src/modules/finance/models/savingsGoal.model.js';
import { Task } from '../src/modules/tasks/models/task.model.js';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import { UserXp } from '../src/modules/gamification/models/userXp.model.js';
import { XpEvent } from '../src/modules/gamification/models/xpEvent.model.js';
import { dashboardAnalyticsQuerySchema } from '../src/modules/dashboard/validations/dashboard.validator.js';
import { getDashboardAnalytics } from '../src/modules/dashboard/services/dashboardService.js';

const query = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
});

const setupAnalyticsStubs = (overrides = {}) => {
  const originals = [];
  const stub = (target, key, value) => {
    originals.push([target, key, target[key]]);
    target[key] = value;
  };
  const captured = {};
  const settings = {
    timezone: 'Asia/Kolkata',
    units: overrides.units || 'metric',
    enabledModules: [
      { moduleKey: 'leaderboard', enabled: false },
      ...(overrides.enabledModules || []),
    ],
  };
  const results = {
    tasks: [{
      today: [{ total: 5, completed: 3 }],
      status: [
        { _id: 'done', count: 3 },
        { _id: 'todo', count: 2 },
        { _id: 'in_progress', count: 1 },
      ],
      completedByDay: [{ _id: '2026-12-24', count: 2 }],
    }],
    habits: [
      { _id: { day: '2026-12-23', habitId: 'habit-one' }, count: 1 },
      { _id: { day: '2026-12-24', habitId: 'habit-one' }, count: 1 },
    ],
    transactions: [{
      cashFlow: [{ _id: '2026-12-24', income: 200, expense: 100 }],
      expensesByCategory: [
        { _id: { name: 'Food', color: '#123456' }, amount: 100 },
      ],
    }],
    xp: [{
      today: [{ total: 25 }],
      earnedByDay: [{ _id: '2026-12-24', amount: 20 }],
      questsCompletedByDay: [{ _id: '2026-12-24', count: 1 }],
    }],
    journal: [{
      total: [{ count: 2 }],
      moods: [{ _id: 'Good', count: 1 }, { _id: 'Great', count: 1 }],
    }],
    workouts: [{ _id: '2026-12-24', count: 1 }],
    metrics: [{
      _id: '2026-12-24',
      weight: 72,
      chest: null,
      waist: 80,
      hips: null,
      arms: null,
      legs: null,
    }],
    quests: [
      { completed: true },
      { completed: false },
    ],
    savings: [{ name: 'Emergency fund', currentAmount: 500, targetAmount: 1000 }],
    noteCount: 3,
    xpProfile: { totalXp: 130, streak: 4 },
  };

  stub(UserSettings, 'findOne', () => query(settings));
  stub(UserXp, 'findOne', () => query(overrides.empty ? null : results.xpProfile));
  stub(XpEvent, 'aggregate', async (pipeline) => {
    captured.xpPipeline = pipeline;
    return overrides.empty ? [] : results.xp;
  });
  stub(Task, 'aggregate', async (pipeline) => {
    captured.taskPipeline = pipeline;
    return overrides.empty ? [] : results.tasks;
  });
  stub(Task, 'updateMany', async () => ({ modifiedCount: 0 }));
  stub(HabitLog, 'aggregate', async (pipeline) => {
    captured.habitPipeline = pipeline;
    return overrides.empty ? [] : results.habits;
  });
  stub(Transaction, 'aggregate', async (pipeline) => {
    captured.transactionPipeline = pipeline;
    return overrides.empty ? [] : results.transactions;
  });
  stub(SavingsGoal, 'find', (filter) => {
    captured.savingsFilter = filter;
    return { select: () => ({ lean: async () => (overrides.empty ? [] : results.savings) }) };
  });
  stub(WorkoutLog, 'aggregate', async (pipeline) => {
    captured.workoutPipeline = pipeline;
    return overrides.empty ? [] : results.workouts;
  });
  stub(BodyMetric, 'aggregate', async (pipeline) => {
    captured.metricPipeline = pipeline;
    return overrides.empty ? [] : results.metrics;
  });
  stub(JournalEntry, 'aggregate', async (pipeline) => {
    captured.journalPipeline = pipeline;
    return overrides.empty ? [] : results.journal;
  });
  stub(Note, 'countDocuments', async (filter) => {
    captured.noteFilter = filter;
    return overrides.empty ? 0 : results.noteCount;
  });
  stub(Quest, 'deleteMany', async () => ({}));
  stub(Quest, 'countDocuments', async (filter) => {
    captured.questFilter = filter;
    return 1;
  });
  stub(Quest, 'find', (filter) => {
    captured.questFindFilter = filter;
    return { sort: async () => (overrides.empty ? [] : results.quests) };
  });

  return {
    captured,
    restore: () => originals.reverse().forEach(([target, key, original]) => {
      target[key] = original;
    }),
  };
};

test('analytics validates supported ranges and rejects unknown query fields', () => {
  assert.equal(dashboardAnalyticsQuerySchema.parse({}).range, '30d');
  assert.equal(dashboardAnalyticsQuerySchema.safeParse({ range: '7d' }).success, true);
  assert.equal(dashboardAnalyticsQuerySchema.safeParse({ range: 'forever' }).success, false);
  assert.equal(dashboardAnalyticsQuerySchema.safeParse({ range: '7d', userId: 'other' }).success, false);
});

test('analytics returns aggregated totals and groups all data by the selected timezone', async () => {
  const userId = new mongoose.Types.ObjectId();
  const { captured, restore } = setupAnalyticsStubs();

  try {
    const data = await getDashboardAnalytics(
      userId,
      '7d',
      new Date('2026-12-24T13:38:00.000Z')
    );

    assert.deepEqual(data.today.tasks, { total: 5, completed: 3 });
    assert.deepEqual(data.today.quests, { done: 1, pending: 1, total: 2 });
    assert.equal(data.today.streak, 4);
    assert.deepEqual(data.today.xp.level, {
      level: 1,
      rank: 'Rookie',
      xpIntoLevel: 30,
      xpForNextLevel: 150,
      percent: 20,
    });
    assert.deepEqual(data.charts.tasks.status, [
      { name: 'Done', value: 3 },
      { name: 'Pending', value: 3 },
    ]);
    assert.equal(data.charts.finance.cashFlow.length, 7);
    assert.deepEqual(data.charts.finance.cashFlow.at(-1), {
      key: '2026-12-24',
      income: 200,
      expense: 100,
    });
    assert.deepEqual(data.charts.finance.expensesByCategory, [
      { name: 'Food', amount: 100, color: '#123456' },
    ]);
    assert.equal(data.charts.habits.daysWithLogs, 2);
    assert.equal(data.charts.fitness.bodyMetrics[0].weight, 72);
    assert.equal(data.charts.journal.entryCount, 2);
    assert.equal(data.charts.notes.createdCount, 3);
    assert.equal(data.today.leaderboardRank, null);
    assert.equal(data.range.timeZone, 'Asia/Kolkata');

    const expectedStart = new Date('2026-12-17T18:30:00.000Z');
    assert.equal(captured.transactionPipeline[0].$match.date.$gte.getTime(), expectedStart.getTime());
    assert.equal(captured.taskPipeline[1].$facet.today[0].$match.$or[0].dueDate.$gte.toISOString(), '2026-12-23T18:30:00.000Z');

    for (const name of ['task', 'habit', 'transaction', 'workout', 'metric', 'journal', 'xp']) {
      assert.equal(captured[`${name}Pipeline`][0].$match.userId, userId);
    }
    assert.deepEqual(captured.noteFilter.userId, userId);
    assert.deepEqual(captured.savingsFilter, { userId });
    assert.deepEqual(captured.questFilter.userId, userId);
    assert.deepEqual(captured.questFindFilter.userId, userId);
  } finally {
    restore();
  }
});

test('analytics zero-fills empty periods and omits disabled module data', async () => {
  const userId = new mongoose.Types.ObjectId();
  const { restore } = setupAnalyticsStubs({
    empty: true,
    enabledModules: [
      { moduleKey: 'finance', enabled: false },
      { moduleKey: 'fitness', enabled: false },
    ],
  });

  try {
    const data = await getDashboardAnalytics(
      userId,
      '7d',
      new Date('2026-12-24T13:38:00.000Z')
    );

    assert.equal(data.today.tasks.total, 0);
    assert.equal(data.today.quests.total, 0);
    assert.equal(data.charts.tasks.completedByPeriod.length, 7);
    assert.ok(data.charts.tasks.completedByPeriod.every((point) => point.value === 0));
    assert.equal(data.charts.finance, null);
    assert.equal(data.charts.fitness, null);
    assert.equal(data.charts.journal.entryCount, 0);
    assert.equal(data.charts.notes.createdCount, 0);
  } finally {
    restore();
  }
});

test('analytics includes the saved measurement preference', async () => {
  const { restore } = setupAnalyticsStubs({ units: 'imperial' });

  try {
    const data = await getDashboardAnalytics(
      new mongoose.Types.ObjectId(),
      '7d',
      new Date('2026-12-24T13:38:00.000Z')
    );

    assert.equal(data.range.units, 'imperial');
    assert.equal(data.charts.fitness.bodyMetrics[0].weight, 72);
  } finally {
    restore();
  }
});
