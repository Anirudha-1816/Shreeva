import { Router } from 'express';
import {
  getTransactions,
  createTransaction,
  getMonthlySummary,
  getCategories,
  createCategory,
  getBudgets,
  createBudget,
  checkBudgetStatus,
  getSavingsGoals,
  createSavingsGoal,
  addToSavings,
  exportToCSV,
} from '../controllers/finance.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  addToSavingsSchema,
  createBudgetSchema,
  createCategorySchema,
  createSavingsGoalSchema,
  createTransactionSchema,
} from '../validations/finance.validator.js';

const router = Router();

router.use(auth);

// Transactions
router.get('/transactions', getTransactions);
router.post('/transactions', validate(createTransactionSchema), createTransaction);

// Monthly summary
router.get('/summary/monthly', getMonthlySummary);

// Categories
router.get('/categories', getCategories);
router.post('/categories', validate(createCategorySchema), createCategory);

// Budgets
router.get('/budgets', getBudgets);
router.post('/budgets', validate(createBudgetSchema), createBudget);
router.get('/budgets/:categoryId/status', checkBudgetStatus);

// Savings goals
router.get('/savings', getSavingsGoals);
router.post('/savings', validate(createSavingsGoalSchema), createSavingsGoal);
router.post('/savings/:goalId/add', validate(addToSavingsSchema), addToSavings);

// Export
router.get('/export/csv', exportToCSV);

export default router;