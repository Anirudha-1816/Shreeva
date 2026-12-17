import { Transaction } from '../models/transaction.model.js';
import { Category } from '../models/category.model.js';
import { Budget } from '../models/budget.model.js';
import { SavingsGoal } from '../models/savingsGoal.model.js';
import { RecurringRule } from '../models/recurringRule.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { startOfUtcDay, startOfUtcMonth, utcDateRange } from '../../../utils/date.js';

export const createTransaction = async (userId, data) => {
  const today = startOfUtcDay();
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const existingExpenseToday = data.type === 'expense'
    ? await Transaction.exists({
        userId,
        type: 'expense',
        createdAt: { $gte: today, $lt: tomorrow },
      })
    : true;

  if (data.category && !await Category.exists({ _id: data.category, userId })) {
    throw new ApiError(404, 'Category not found');
  }

  const transaction = await Transaction.create({ ...data, userId });

  if (data.type === 'expense' && !existingExpenseToday) {
    await recordXp(
      userId,
      'LOG_EXPENSE_DAILY',
      5,
      `expense-${userId}-${today.toISOString()}`
    );
  }

  return transaction;
};

export const getTransactions = async (userId, { startDate, endDate, type, page = 1, limit = 20 } = {}) => {
  const query = { userId };
  const skip = (page - 1) * limit;

  if (type) query.type = type;
  if (startDate || endDate) {
    query.date = {};
    Object.assign(query.date, utcDateRange(startDate, endDate));
  }

  const [transactions, total] = await Promise.all([
    Transaction.find(query)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Transaction.countDocuments(query),
  ]);

  return {
    transactions,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
};

export const getMonthlySummary = async (userId, year, month) => {
  const startDate = startOfUtcMonth(year, month);
  const endDate = startOfUtcMonth(year, month + 1);

  const transactions = await Transaction.find({
    userId,
    date: { $gte: startDate, $lt: endDate },
  }).populate('category', 'name').lean();

  const summary = {
    income: 0,
    expense: 0,
    byCategory: {},
  };

  for (const t of transactions) {
    if (t.type === 'income') {
      summary.income += t.amount;
    } else {
      summary.expense += t.amount;
      const catName = t.category?.name || 'Other';
      if (!summary.byCategory[catName]) {
        summary.byCategory[catName] = { income: 0, expense: 0 };
      }
      summary.byCategory[catName].expense += t.amount;
    }
  }

  return { summary, transactions };
};

export const createCategory = async (userId, data) => {
  const category = await Category.create({ ...data, userId });
  return category;
};

export const getCategories = async (userId, type) => {
  const query = { userId };
  if (type) query.type = type;
  const categories = await Category.find(query).sort({ name: 1 });
  return categories;
};

const calculatePeriodEnd = (period, date) => {
  const d = new Date(date);
  switch (period) {
    case 'weekly':
      d.setUTCDate(d.getUTCDate() + 7 - d.getUTCDay());
      break;
    case 'monthly':
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case 'yearly':
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
    default:
      d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return d;
};

export const createBudget = async (userId, data) => {
  if (!await Category.exists({ _id: data.categoryId, userId })) {
    throw new ApiError(404, 'Category not found');
  }
  const periodEnd = calculatePeriodEnd(data.period, data.periodStart || new Date());
  const budget = await Budget.create({ ...data, userId, periodEnd });
  return budget;
};

export const getBudgets = async (userId, period = 'monthly') => {
  const now = new Date();
  const periodEnd = calculatePeriodEnd(period, now);

  const budgets = await Budget.find({
    userId,
    periodEnd: { $gte: now },
    isCompleted: false,
  });

  return budgets;
};

export const checkBudgetStatus = async (userId, categoryId) => {
  const budget = await Budget.findOne({ userId, categoryId, isCompleted: false });
  if (!budget) return null;

  const spentThisPeriod = await Transaction.aggregate([
    { $match: { userId, category: categoryId, type: 'expense', date: { $gte: budget.periodStart } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]).then(r => r[0]?.total || 0);

  return {
    ...budget.toObject(),
    spent: spentThisPeriod,
    percentage: (spentThisPeriod / budget.amount) * 100,
    warning: spentThisPeriod >= budget.amount * budget.warningThreshold,
    isMet: spentThisPeriod >= budget.amount,
  };
};

export const createSavingsGoal = async (userId, data) => {
  const goal = await SavingsGoal.create({ ...data, userId });
  return goal;
};

export const addToSavings = async (userId, goalId, amount) => {
  const goal = await SavingsGoal.findOne({ userId, _id: goalId });
  if (!goal) throw new ApiError(404, 'Savings goal not found');

  goal.currentAmount += amount;
  if (goal.currentAmount >= goal.targetAmount) {
    goal.isCompleted = true;
  }
  await goal.save();

  // Check for budget milestone achievement
  const budgetCompleted = await Budget.countDocuments({ userId, isCompleted: true });
  if (budgetCompleted > 0) {
    await checkMoneySavedMilestone(userId, goal.currentAmount);
  }

  return goal;
};

export const checkMoneySavedMilestone = async (userId, totalSaved) => {
  const milestones = [5000, 10000, 50000, 100000];
  const UserAchievement = (await import('../../gamification/models/userAchievement.model.js')).UserAchievement;
  for (const milestone of milestones) {
    if (totalSaved >= milestone && totalSaved - milestone < milestone) {
      const existing = await UserAchievement.findOne({
        userId,
        achievementKey: 'MONEY_SAVED',
      });
      if (!existing) {
        await UserAchievement.create({
          userId,
          achievementKey: 'MONEY_SAVED',
          referenceId: `saved-${milestone}`,
        });
      }
    }
  }
};

export const getSavingsGoals = async (userId) => {
  const goals = await SavingsGoal.find({ userId }).sort({ createdAt: -1 });
  return goals;
};

const calculateNextDate = (rule) => {
  const lastDate = rule.lastGeneratedAt || new Date();
  const next = new Date(lastDate);
  switch (rule.frequency) {
    case 'daily':
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case 'weekly':
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case 'monthly':
      next.setUTCMonth(next.getUTCMonth() + 1);
      break;
    case 'yearly':
      next.setUTCFullYear(next.getUTCFullYear() + 1);
      break;
  }
  return next;
};

export const processRecurring = async (userId, type) => {
  const rules = await RecurringRule.find({ userId, type });
  const results = [];

  for (const rule of rules) {
    if (rule.isCompleted && rule.until && rule.until < new Date()) continue;

    const nextDate = calculateNextDate(rule);
    if (!nextDate || (rule.until && nextDate > rule.until)) {
      rule.isCompleted = true;
      await rule.save();
      continue;
    }

    // Create the recurring transaction
    const refRule = await RecurringRule.findById(rule.transactionId).populate('originalTransaction');
    if (refRule?.originalTransaction) {
      const original = refRule.originalTransaction.toObject();
      delete original._id;
      delete original.category;
      delete original.recurringRuleId;
      await Transaction.create({ ...original, userId, date: nextDate });
    }

    rule.lastGeneratedAt = nextDate;
    await rule.save();
    results.push(nextDate);
  }

  return results;
};

export const exportToCSV = async (userId, { startDate, endDate }) => {
  const filter = { userId };
  const dateRange = utcDateRange(startDate, endDate);
  if (Object.keys(dateRange).length > 0) filter.date = dateRange;
  const transactions = await Transaction.find(filter).select({
    type: 1,
    amount: 1,
    category: 1,
    note: 1,
    paymentMethod: 1,
    date: 1,
    _id: 0,
  });

  return transactions;
};