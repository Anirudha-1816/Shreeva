import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as financeService from '../services/financeService.js';

export const getTransactions = asyncHandler(async (req, res) => {
  const { startDate, endDate, type, page = 1, limit = 20 } = req.query;
  const result = await financeService.getTransactions(req.user._id, { startDate, endDate, type, page: Number(page), limit: Number(limit) });
  res.json({ success: true, data: result });
});

export const createTransaction = asyncHandler(async (req, res) => {
  const transaction = await financeService.createTransaction(req.user._id, req.body);
  res.status(201).json({ success: true, data: transaction });
});

export const getMonthlySummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const year = req.query.year === undefined ? now.getUTCFullYear() : Number(req.query.year);
  const month = req.query.month === undefined ? now.getUTCMonth() : Number(req.query.month);
  const summary = await financeService.getMonthlySummary(req.user._id, year, month);
  res.json({ success: true, data: summary });
});

export const getCategories = asyncHandler(async (req, res) => {
  const { type } = req.query;
  const categories = await financeService.getCategories(req.user._id, type);
  res.json({ success: true, data: categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await financeService.createCategory(req.user._id, req.body);
  res.status(201).json({ success: true, data: category });
});

export const getBudgets = asyncHandler(async (req, res) => {
  const { period = 'monthly' } = req.query;
  const budgets = await financeService.getBudgets(req.user._id, period);
  res.json({ success: true, data: budgets });
});

export const createBudget = asyncHandler(async (req, res) => {
  const budget = await financeService.createBudget(req.user._id, req.body);
  res.status(201).json({ success: true, data: budget });
});

export const checkBudgetStatus = asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const status = await financeService.checkBudgetStatus(req.user._id, categoryId);
  res.json({ success: true, data: status });
});

export const getSavingsGoals = asyncHandler(async (req, res) => {
  const goals = await financeService.getSavingsGoals(req.user._id);
  res.json({ success: true, data: goals });
});

export const createSavingsGoal = asyncHandler(async (req, res) => {
  const goal = await financeService.createSavingsGoal(req.user._id, req.body);
  res.status(201).json({ success: true, data: goal });
});

export const addToSavings = asyncHandler(async (req, res) => {
  const { goalId } = req.params;
  const { amount } = req.body;
  const goal = await financeService.addToSavings(req.user._id, goalId, amount);
  res.json({ success: true, data: goal });
});

export const exportToCSV = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const transactions = await financeService.exportToCSV(req.user._id, { startDate, endDate });
  res.json({ success: true, data: transactions });
});