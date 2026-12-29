import { User } from '../../auth/models/user.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { normalizeLegacyTasks } from '../../tasks/services/taskService.js';
import { Habit } from '../../habits/models/habit.model.js';
import { HabitLog } from '../../habits/models/habitLog.model.js';
import {
  BodyMetric,
  WorkoutLog,
} from '../../fitness/models/exercise.model.js';
import { Transaction } from '../../finance/models/transaction.model.js';
import { Category } from '../../finance/models/category.model.js';
import { SavingsGoal } from '../../finance/models/savingsGoal.model.js';
import { JournalEntry } from '../../journal/models/journal.model.js';
import { Note } from '../../notes/models/note.model.js';
import { SleepLog } from '../../sleep/models/sleep.model.js';
import { UserSettings } from '../../settings/models/userSettings.model.js';
import { UserXp } from '../../gamification/models/userXp.model.js';
import { XpEvent } from '../../gamification/models/xpEvent.model.js';
import { getTodaysQuests } from '../../quests/services/questService.js';
import { getUserRanking } from '../../leaderboard/services/leaderboardService.js';
import { getUserXp } from '../../gamification/services/xpService.js';
import { DAILY_XP_CAP, calculateLevel, getRankTitle } from '../../gamification/constants/gamification.js';
import { getZonedDateRange, startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

const DEFAULT_ENABLED_MODULES = [
  'tasks',
  'habits',
  'finance',
  'smoking',
  'food',
  'fitness',
  'sleep',
  'journal',
  'notes',
  'goals',
  'quests',
  'leaderboard',
];

const dateKeyExpression = (field, timeZone) => ({
  $dateToString: {
    format: '%Y-%m-%d',
    date: field,
    timezone: timeZone,
  },
});

const addCalendarDays = (dateKey, days) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getBucketKey = (dateKey, bucketUnit) => {
  if (bucketUnit === 'month') return dateKey.slice(0, 7);
  if (bucketUnit === 'week') {
    const date = new Date(`${dateKey}T00:00:00.000Z`);
    const daysSinceMonday = (date.getUTCDay() + 6) % 7;
    return addCalendarDays(dateKey, -daysSinceMonday);
  }
  return dateKey;
};

const getBucketKeys = ({ startKey, todayKey, bucketUnit }) => {
  if (bucketUnit === 'month') {
    const keys = [];
    const start = new Date(`${startKey.slice(0, 7)}-01T00:00:00.000Z`);
    const end = new Date(`${todayKey.slice(0, 7)}-01T00:00:00.000Z`);
    while (start <= end) {
      keys.push(start.toISOString().slice(0, 7));
      start.setUTCMonth(start.getUTCMonth() + 1);
    }
    return keys;
  }

  const keys = [];
  let dateKey = bucketUnit === 'week' ? getBucketKey(startKey, 'week') : startKey;
  while (dateKey <= todayKey) {
    keys.push(dateKey);
    dateKey = addCalendarDays(dateKey, bucketUnit === 'week' ? 7 : 1);
  }
  return keys;
};

const fillSeries = (rows, range, fields) => {
  const valuesByKey = new Map(
    getBucketKeys(range).map((key) => [
      key,
      Object.fromEntries(fields.map((field) => [field, 0])),
    ])
  );

  for (const row of rows) {
    const key = getBucketKey(row._id, range.bucketUnit);
    const values = valuesByKey.get(key);
    if (!values) continue;
    for (const field of fields) values[field] += Number(row[field]) || 0;
  }

  return [...valuesByKey].map(([key, values]) => ({ key, ...values }));
};

const enabled = (modules, moduleKey) => (
  modules.find((module) => module.moduleKey === moduleKey)?.enabled !== false
);

const buildTaskPipeline = (userId, range, timeZone) => [
  { $match: { userId } },
  {
    $facet: {
      today: [
        {
          $match: {
            $or: [
              { dueDate: { $gte: range.todayStart, $lt: range.todayEnd } },
              { dueDate: { $exists: false } },
            ],
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
          },
        },
      ],
      status: [
        { $match: { createdAt: { $gte: range.startDate, $lt: range.endDate } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ],
      completedByDay: [
        {
          $match: {
            status: 'done',
            completedAt: { $gte: range.startDate, $lt: range.endDate },
          },
        },
        {
          $group: {
            _id: dateKeyExpression('$completedAt', timeZone),
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ],
    },
  },
];

const buildTransactionPipeline = (userId, range, timeZone) => [
  { $match: { userId, date: { $gte: range.startDate, $lt: range.endDate } } },
  {
    $facet: {
      cashFlow: [
        {
          $group: {
            _id: dateKeyExpression('$date', timeZone),
            income: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] } },
            expense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ],
      expensesByCategory: [
        { $match: { type: 'expense' } },
        {
          $lookup: {
            from: Category.collection.name,
            let: { categoryId: '$category' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$_id', '$$categoryId'] },
                      { $eq: ['$userId', userId] },
                    ],
                  },
                },
              },
              { $project: { name: 1, color: 1 } },
            ],
            as: 'categoryDetails',
          },
        },
        { $unwind: { path: '$categoryDetails', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: {
              categoryId: '$category',
              name: { $ifNull: ['$categoryDetails.name', 'Other'] },
              color: '$categoryDetails.color',
            },
            amount: { $sum: '$amount' },
          },
        },
        { $sort: { amount: -1 } },
      ],
    },
  },
];

const buildXpPipeline = (userId, range, timeZone) => [
  { $match: { userId } },
  {
    $facet: {
      today: [
        { $match: { date: { $gte: range.todayStart, $lt: range.todayEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ],
      earnedByDay: [
        { $match: { date: { $gte: range.startDate, $lt: range.endDate } } },
        {
          $group: {
            _id: dateKeyExpression('$date', timeZone),
            amount: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ],
      questsCompletedByDay: [
        {
          $match: {
            action: 'COMPLETE_DAILY_QUEST',
            date: { $gte: range.startDate, $lt: range.endDate },
          },
        },
        {
          $group: {
            _id: dateKeyExpression('$date', timeZone),
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ],
    },
  },
];

const buildWorkoutPipeline = (userId, range, timeZone) => {
  const workoutDate = {
    $dateToString: {
      format: '%Y-%m-%d',
      date: '$workoutDate',
      timezone: timeZone,
    },
  };
  return [
    {
      $match: {
        userId,
        $or: [
          {
            recordType: 'session',
            status: 'completed',
            startedAt: { $gte: range.startDate, $lt: range.endDate },
          },
          {
            recordType: { $ne: 'session' },
            workoutDate: { $gte: range.startDate, $lt: range.endDate },
          },
        ],
      },
    },
    {
      $project: {
        chartDate: {
          $cond: [{ $eq: ['$recordType', 'session'] }, '$startedAt', '$workoutDate'],
        },
        workoutKey: {
          $ifNull: [
            '$sessionId',
            { $concat: ['legacy-', workoutDate] },
          ],
        },
      },
    },
    {
      $group: {
        _id: {
          day: dateKeyExpression('$chartDate', timeZone),
          workout: '$workoutKey',
        },
      },
    },
    { $group: { _id: '$_id.day', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ];
};

const buildBodyMetricPipeline = (userId, range, timeZone) => [
  { $match: { userId, date: { $gte: range.startDate, $lt: range.endDate } } },
  {
    $group: {
      _id: dateKeyExpression('$date', timeZone),
      weight: { $avg: '$weight' },
      chest: { $avg: '$chest' },
      waist: { $avg: '$waist' },
      hips: { $avg: '$hips' },
      arms: { $avg: '$arms' },
      legs: { $avg: '$legs' },
    },
  },
  { $sort: { _id: 1 } },
];

const buildJournalPipeline = (userId, range) => [
  { $match: { userId, date: { $gte: range.startDate, $lt: range.endDate } } },
  {
    $facet: {
      total: [{ $count: 'count' }],
      moods: [
        { $match: { mood: { $gte: 1 } } },
        {
          $group: {
            _id: { $ifNull: ['$moodLabel', { $toString: '$mood' }] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ],
    },
  },
];

const summarizeHabitDays = (rows, range) => {
  const logsByDay = new Map();
  for (const row of rows) {
    const day = row._id.day;
    const habits = logsByDay.get(day) || new Set();
    habits.add(String(row._id.habitId));
    logsByDay.set(day, habits);
  }

  const dailyConsistency = [];
  for (let day = range.startKey; day <= range.todayKey; day = addCalendarDays(day, 1)) {
    dailyConsistency.push({ key: day, count: logsByDay.get(day)?.size || 0 });
  }
  const daysWithLogs = dailyConsistency.filter((day) => day.count > 0).length;

  return {
    daysWithLogs,
    daysWithoutLogs: dailyConsistency.length - daysWithLogs,
    totalDays: dailyConsistency.length,
    dailyConsistency,
  };
};

const getEnabledModules = (settings) => {
  if (settings?.enabledModules?.length) return settings.enabledModules;
  return DEFAULT_ENABLED_MODULES.map((moduleKey) => ({ moduleKey, enabled: true }));
};

const limitCategorySlices = (categories) => {
  if (categories.length <= 6) {
    return categories.map(({ _id, amount }) => ({
      name: _id.name,
      amount,
      color: _id.color || null,
    }));
  }

  const topCategories = categories.slice(0, 5).map(({ _id, amount }) => ({
    name: _id.name,
    amount,
    color: _id.color || null,
  }));
  const otherAmount = categories.slice(5).reduce((total, category) => total + category.amount, 0);
  return [...topCategories, { name: 'Other', amount: otherAmount, color: null }];
};

const getLevelProgress = (totalXp) => {
  const level = calculateLevel(totalXp);
  const xpAtLevelStart = 100 * level + 25 * level * (level - 1);
  const xpForNextLevel = 100 + 50 * level;
  const xpIntoLevel = Math.max(0, totalXp - xpAtLevelStart);
  return {
    level,
    rank: getRankTitle(level),
    xpIntoLevel,
    xpForNextLevel,
    percent: Math.min(100, (xpIntoLevel / xpForNextLevel) * 100),
  };
};

const summarizeTaskStatus = (rows) => {
  const counts = Object.fromEntries(rows.map(({ _id, count }) => [_id, count]));
  const done = counts.done || 0;
  const pending = (counts.todo || 0) + (counts.in_progress || 0);
  return {
    done,
    pending,
    total: done + pending,
  };
};

const toDateSeries = (rows, range, field) => (
  fillSeries(rows, range, [field]).map(({ key, [field]: value }) => ({ key, value }))
);

export const getSummary = async (userId) => {
  await normalizeLegacyTasks(userId);
  const startOfDay = startOfUtcDay();
  const startOfTomorrow = startOfNextUtcDay(startOfDay);

  const taskFilter = {
    userId,
    $or: [
      { dueDate: { $gte: startOfDay, $lt: startOfTomorrow } },
      { dueDate: { $exists: false } },
    ],
  };

  const [
    taskCount,
    completedTaskCount,
    habitCount,
    completedHabitCount,
    expenseSummary,
    latestSleep,
    xp,
  ] = await Promise.all([
    Task.countDocuments(taskFilter),
    Task.countDocuments({ ...taskFilter, status: 'done' }),
    Habit.countDocuments({ userId }),
    HabitLog.countDocuments({
      userId,
      date: { $gte: startOfDay, $lt: startOfTomorrow },
    }),
    Transaction.aggregate([
      {
        $match: {
          userId,
          type: 'expense',
          date: { $gte: startOfDay, $lt: startOfTomorrow },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    SleepLog.findOne({ userId }).sort({ bedtime: -1 }).lean(),
    getUserXp(userId),
  ]);

  return {
    tasks: { total: taskCount, completed: completedTaskCount },
    habits: { total: habitCount, completed: completedHabitCount },
    spentToday: expenseSummary[0]?.total || 0,
    latestSleep: latestSleep
      ? {
          duration: latestSleep.duration,
          quality: latestSleep.quality,
          loggedAt: latestSleep.loggedAt,
        }
      : null,
    xp,
  };
};

export const getDashboardAnalytics = async (userId, rangeName = '30d', now = new Date()) => {
  const settings = await UserSettings.findOne({ userId })
    .select('enabledModules timezone units')
    .lean();
  const user = settings ? null : await User.findById(userId).select('timezone').lean();
  const timeZone = settings?.timezone || user?.timezone || 'UTC';
  const range = getZonedDateRange(rangeName, timeZone, now);
  const modules = getEnabledModules(settings);
  const moduleEnabled = (key) => enabled(modules, key);
  const activeQuestModules = DEFAULT_ENABLED_MODULES.filter(moduleEnabled);
  const include = {
    tasks: moduleEnabled('tasks'),
    quests: moduleEnabled('quests'),
    habits: moduleEnabled('habits'),
    finance: moduleEnabled('finance'),
    fitness: moduleEnabled('fitness'),
    journal: moduleEnabled('journal'),
    notes: moduleEnabled('notes'),
    leaderboard: moduleEnabled('leaderboard'),
  };

  if (include.tasks) await normalizeLegacyTasks(userId);

  const operations = [
    UserXp.findOne({ userId }).select('totalXp streak').lean(),
    XpEvent.aggregate(buildXpPipeline(userId, range, timeZone)),
  ];
  if (include.tasks) operations.push(Task.aggregate(buildTaskPipeline(userId, range, timeZone)));
  if (include.quests && activeQuestModules.length) {
    operations.push(getTodaysQuests(userId, activeQuestModules, timeZone));
  } else {
    operations.push(Promise.resolve(null));
  }
  if (include.habits) {
    operations.push(HabitLog.aggregate([
      {
        $match: {
          userId,
          createdAt: { $gte: range.startDate, $lt: range.endDate },
        },
      },
      {
        $group: {
          _id: {
            day: dateKeyExpression('$createdAt', timeZone),
            habitId: '$habitId',
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.day': 1 } },
    ]));
  } else {
    operations.push(Promise.resolve(null));
  }
  if (include.finance) {
    operations.push(Transaction.aggregate(buildTransactionPipeline(userId, range, timeZone)));
    operations.push(
      SavingsGoal.find({ userId })
        .select('name currentAmount targetAmount')
        .lean()
    );
  } else {
    operations.push(Promise.resolve(null), Promise.resolve(null));
  }
  if (include.fitness) {
    operations.push(WorkoutLog.aggregate(buildWorkoutPipeline(userId, range, timeZone)));
    operations.push(BodyMetric.aggregate(buildBodyMetricPipeline(userId, range, timeZone)));
  } else {
    operations.push(Promise.resolve(null), Promise.resolve(null));
  }
  if (include.journal) {
    operations.push(JournalEntry.aggregate(buildJournalPipeline(userId, range)));
  } else {
    operations.push(Promise.resolve(null));
  }
  if (include.notes) {
    operations.push(Note.countDocuments({
      userId,
      createdAt: { $gte: range.startDate, $lt: range.endDate },
    }));
  } else {
    operations.push(Promise.resolve(null));
  }
  if (include.leaderboard) operations.push(getUserRanking(userId));
  else operations.push(Promise.resolve(null));

  const [
    xpProfile,
    xpFacetsResult,
    taskFacetsResult,
    todayQuests,
    habitRows,
    financeFacetsResult,
    savingsGoals,
    workoutRows,
    bodyMetricRows,
    journalFacetsResult,
    noteCount,
    leaderboard,
  ] = await Promise.all(operations);

  const xpFacets = xpFacetsResult?.[0] || {};
  const xpTotal = xpProfile?.totalXp || 0;
  const levelProgress = getLevelProgress(xpTotal);
  const xpToday = xpFacets.today?.[0]?.total || 0;
  const taskFacets = taskFacetsResult?.[0] || {};
  const taskToday = taskFacets.today?.[0] || { total: 0, completed: 0 };
  const tasksStatus = summarizeTaskStatus(taskFacets.status || []);
  const quests = Array.isArray(todayQuests) ? todayQuests : [];
  const completedQuests = quests.filter((quest) => quest.completed).length;
  const questStatus = {
    done: completedQuests,
    pending: quests.length - completedQuests,
    total: quests.length,
  };
  const financeFacets = financeFacetsResult?.[0] || {};
  const journalFacets = journalFacetsResult?.[0] || {};
  const journalEntries = journalFacets.total?.[0]?.count || 0;

  const analytics = {
    range: {
      name: range.range,
      timeZone: range.timeZone,
      bucketUnit: range.bucketUnit,
      units: settings?.units === 'imperial' ? 'imperial' : 'metric',
    },
    modules: include,
    today: {
      tasks: include.tasks
        ? { total: taskToday.total, completed: taskToday.completed }
        : null,
      quests: include.quests ? questStatus : null,
      streak: xpProfile?.streak || 0,
      xp: {
        total: xpTotal,
        earnedToday: xpToday,
        dailyCap: DAILY_XP_CAP,
        remainingToday: Math.max(0, DAILY_XP_CAP - xpToday),
        level: levelProgress,
      },
      leaderboardRank: include.leaderboard ? leaderboard?.rank ?? null : null,
    },
    charts: {
      tasks: include.tasks
        ? {
            status: [
              { name: 'Done', value: tasksStatus.done },
              { name: 'Pending', value: tasksStatus.pending },
            ],
            completedByPeriod: toDateSeries(taskFacets.completedByDay || [], range, 'count'),
          }
        : null,
      quests: include.quests
        ? {
            todayStatus: [
              { name: 'Done', value: questStatus.done },
              { name: 'Pending', value: questStatus.pending },
            ],
            completedByPeriod: toDateSeries(
              xpFacets.questsCompletedByDay || [],
              range,
              'count'
            ),
          }
        : null,
      habits: include.habits ? summarizeHabitDays(habitRows || [], range) : null,
      finance: include.finance
        ? {
            cashFlow: fillSeries(financeFacets.cashFlow || [], range, ['income', 'expense']),
            expensesByCategory: limitCategorySlices(financeFacets.expensesByCategory || []),
            savingsGoals: (savingsGoals || []).map((goal) => ({
              name: goal.name,
              currentAmount: goal.currentAmount,
              targetAmount: goal.targetAmount,
            })),
          }
        : null,
      fitness: include.fitness
        ? {
            workoutsByPeriod: toDateSeries(workoutRows || [], range, 'count'),
            bodyMetrics: (bodyMetricRows || []).map((metric) => ({
              key: metric._id,
              weight: metric.weight ?? null,
              chest: metric.chest ?? null,
              waist: metric.waist ?? null,
              hips: metric.hips ?? null,
              arms: metric.arms ?? null,
              legs: metric.legs ?? null,
            })),
          }
        : null,
      xp: {
        earnedByPeriod: toDateSeries(xpFacets.earnedByDay || [], range, 'amount'),
      },
      journal: include.journal
        ? {
            entryCount: journalEntries,
            moods: (journalFacets.moods || []).map(({ _id, count }) => ({
              mood: _id,
              count,
            })),
          }
        : null,
      notes: include.notes ? { createdCount: noteCount || 0 } : null,
    },
  };

  return analytics;
};
