import { Task } from '../../tasks/models/task.model.js';
import { Habit } from '../../habits/models/habit.model.js';
import { HabitLog } from '../../habits/models/habitLog.model.js';
import { Transaction } from '../../finance/models/transaction.model.js';
import { SleepLog } from '../../sleep/models/sleep.model.js';
import { getUserXp } from '../../gamification/services/xpService.js';
import { User } from '../../auth/models/user.model.js';
import { UserSettings } from '../../settings/models/userSettings.model.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

export const getSummary = async (userId) => {
  const startOfDay = startOfUtcDay();
  const startOfTomorrow = startOfNextUtcDay(startOfDay);

  const taskFilter = {
    userId,
    $or: [
      { dueDate: { $gte: startOfDay, $lt: startOfTomorrow } },
      { dueDate: { $exists: false } },
    ],
  };

  const [user, settings] = await Promise.all([
    User.findById(userId).select('currency'),
    UserSettings.findOne({ userId }).select('currency'),
  ]);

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
    currency: settings?.currency || user?.currency || 'INR',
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