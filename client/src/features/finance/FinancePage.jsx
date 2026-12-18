import React, { useState } from 'react';
import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query';
import { financeApi, settingsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Input } from '../../Components/Input';
import { Button } from '../../Components/Button';
import { ProgressBar } from '../../Components/ProgressBar';
import { EmptyState } from '../../Components/EmptyState';
import { formatCurrency } from '../../utils/formatCurrency';

export default function FinancePage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState('transactions');
  const [newTransaction, setNewTransaction] = useState({ type: 'expense', amount: '', category: '', note: '', paymentMethod: 'upi' });
  const [newCategory, setNewCategory] = useState({ name: '', type: 'expense', icon: '💰', color: '#FBBF24' });
  const [newBudget, setNewBudget] = useState({ categoryId: '', amount: '', period: 'monthly' });
  const [newSavings, setNewSavings] = useState({ name: '', targetAmount: '', currentAmount: 0 });

  const { data: transactions = { transactions: [] }, isPending: txPending, error: txError, refetch: refetchTx } = useQuery({
    queryKey: ['transactions'],
    queryFn: ({ signal }) => financeApi.getTransactions({ limit: 50 }, { signal }),
  });

  const { data: categories = [], isPending: categoriesPending, error: categoriesError, refetch: refetchCategories } = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => financeApi.getCategories(undefined, { signal }),
  });

  const { data: budgets = [], isPending: budgetsPending, error: budgetsError, refetch: refetchBudgets } = useQuery({
    queryKey: ['budgets'],
    queryFn: ({ signal }) => financeApi.getBudgets('monthly', { signal }),
  });

  const { data: savingsGoals = [], isPending: savingsPending, error: savingsError, refetch: refetchSavings } = useQuery({
    queryKey: ['savings'],
    queryFn: ({ signal }) => financeApi.getSavingsGoals({ signal }),
  });

  const { data: monthlySummary, isPending: summaryPending, error: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ['monthly-summary'],
    queryFn: ({ signal }) => financeApi.getMonthlySummary({}, { signal }),
  });

  const {
    data: settings = { currency: 'INR' },
    isPending: settingsPending,
    error: settingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
  });

  const budgetStatusQueries = useQueries({
    queries: budgets.map((budget) => ({
      queryKey: ['budget-status', budget.categoryId],
      queryFn: ({ signal }) => financeApi.getBudgetStatus(budget.categoryId, { signal }),
    })),
  });

  const createTxMutation = useMutation({
    mutationFn: (data) => financeApi.createTransaction(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['monthly-summary'] });
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setNewTransaction({ type: 'expense', amount: '', category: '', note: '', paymentMethod: 'upi' });
    },
  });

  const createCatMutation = useMutation({
    mutationFn: (data) => financeApi.createCategory(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setNewCategory({ name: '', type: 'expense', icon: '💰', color: '#FBBF24' });
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: (data) => financeApi.createBudget(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setNewBudget({ categoryId: '', amount: '', period: 'monthly' });
    },
  });

  const createSavingsMutation = useMutation({
    mutationFn: (data) => financeApi.createSavingsGoal(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['savings'] });
      setNewSavings({ name: '', targetAmount: '', currentAmount: 0 });
    },
  });

  const addSavingsMutation = useMutation({
    mutationFn: ({ goalId, amount }) => financeApi.addToSavings(goalId, amount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['savings'] }),
  });

  const expenseCategories = categories.filter(c => c.type === 'expense');
  const incomeCategories = categories.filter(c => c.type === 'income');

  if (txPending) {
    return <div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (txError) {
    return (
      <div className="text-center py-8 text-[var(--color-danger)]">
        <p>{getApiErrorMessage(txError, 'Could not load transactions.')}</p>
        <Button variant="secondary" className="mt-2" onClick={() => refetchTx()}>Retry</Button>
      </div>
    );
  }

  const totalIncome = monthlySummary?.summary?.income || 0;
  const totalExpense = monthlySummary?.summary?.expense || 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Finance</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Track spending, budgets & savings</p>
      </header>

      {categoriesPending && <p className="text-sm text-[var(--color-muted)]">Loading categories...</p>}
      {budgetsPending && <p className="text-sm text-[var(--color-muted)]">Loading budgets...</p>}
      {savingsPending && <p className="text-sm text-[var(--color-muted)]">Loading savings goals...</p>}
      {summaryPending && <p className="text-sm text-[var(--color-muted)]">Loading monthly summary...</p>}
      {categoriesError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(categoriesError, 'Could not load categories.')} <button className="underline" onClick={() => refetchCategories()}>Retry</button></p>}
      {budgetsError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(budgetsError, 'Could not load budgets.')} <button className="underline" onClick={() => refetchBudgets()}>Retry</button></p>}
      {savingsError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(savingsError, 'Could not load savings goals.')} <button className="underline" onClick={() => refetchSavings()}>Retry</button></p>}
      {summaryError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(summaryError, 'Could not load the monthly summary.')} <button className="underline" onClick={() => refetchSummary()}>Retry</button></p>}
      {settingsError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(settingsError, 'Could not load currency settings.')} <button className="underline" onClick={() => refetchSettings()}>Retry</button></p>}
      {[createTxMutation.error, createCatMutation.error, createBudgetMutation.error, createSavingsMutation.error, addSavingsMutation.error].some(Boolean) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {[createTxMutation.error, createCatMutation.error, createBudgetMutation.error, createSavingsMutation.error, addSavingsMutation.error].find(Boolean).response?.data?.message || 'Could not save finance data'}
        </p>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[var(--color-muted)]">Income</div>
          <div className="min-w-0 break-words text-xl font-bold font-display text-[var(--color-success)] sm:text-2xl">{summaryPending || settingsPending ? '…' : summaryError || settingsError ? '—' : formatCurrency(totalIncome, settings.currency)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--color-muted)]">Expenses</div>
          <div className="min-w-0 break-words text-xl font-bold font-display text-[var(--color-danger)] sm:text-2xl">{summaryPending || settingsPending ? '…' : summaryError || settingsError ? '—' : formatCurrency(totalExpense, settings.currency)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--color-muted)]">Balance</div>
          <div className="min-w-0 break-words text-xl font-bold font-display text-white sm:text-2xl">{summaryPending || settingsPending ? '…' : summaryError || settingsError ? '—' : formatCurrency(totalIncome - totalExpense, settings.currency)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--color-muted)]">Savings Rate</div>
          <div className="text-2xl font-bold font-display text-[var(--color-accent)]">{totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0}%</div>
        </Card>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Finance views" className="flex gap-1 overflow-x-auto border-b border-[var(--color-line)]">
        {['transactions', 'categories', 'budgets', 'savings'].map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            role="tab"
            aria-selected={view === v}
            className={`whitespace-nowrap rounded-t-[var(--radius-control)] px-3 py-2 text-sm transition-colors ${
              view === v
                ? 'border-b-2 border-[var(--color-text)] text-[var(--color-text)]'
                : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]'
            }`}
          >
            {v.charAt(0).toUpperCase() + v.slice(1)}
          </button>
        ))}
      </div>

      {/* Transactions Tab */}
      {view === 'transactions' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form onSubmit={(e) => { e.preventDefault(); if (newTransaction.amount) createTxMutation.mutate({ ...newTransaction, amount: parseFloat(newTransaction.amount) }); }} className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
              <select value={newTransaction.type} onChange={(e) => setNewTransaction({...newTransaction, type: e.target.value})} className="min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-2 text-base text-white focus:outline-none focus:border-white sm:text-sm">
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <Input label="Amount" type="number" step="0.01" value={newTransaction.amount} onChange={(e) => setNewTransaction({...newTransaction, amount: e.target.value})} placeholder="0.00" required />
              <Input label="Category" value={newTransaction.category} onChange={(e) => setNewTransaction({...newTransaction, category: e.target.value})} as="select">
                {(newTransaction.type === 'expense' ? expenseCategories : incomeCategories).map(c => <option key={c._id} value={c._id}>{c.icon} {c.name}</option>)}
              </Input>
              <Input label="Note" value={newTransaction.note} onChange={(e) => setNewTransaction({...newTransaction, note: e.target.value})} placeholder="Optional" />
              <Button type="submit" disabled={createTxMutation.isPending} variant="primary" className="md:col-span-1">
                {createTxMutation.isPending ? 'Adding...' : 'Add'}
              </Button>
            </form>
          </Card>

          {transactions.transactions?.length === 0 ? (
            <EmptyState icon="💰" title="No transactions yet" description="Add your first expense or income" />
          ) : (
            <div className="space-y-2">
              {transactions.transactions?.map((tx) => {
                const cat = categories.find(c => c._id === tx.category);
                return (
                  <Card key={tx._id} className="flex flex-col items-stretch gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-2xl">{cat?.icon || '💰'}</span>
                      <div className="min-w-0">
                        <p className="font-medium text-white">{cat?.name || 'Other'}</p>
                        <p className="text-xs text-[var(--color-muted)]">{tx.note || ''}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`font-bold ${tx.type === 'income' ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                        {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, settings.currency)}
                      </p>
                      <p className="text-xs text-[var(--color-muted)]">{new Date(tx.date).toLocaleDateString()}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Categories Tab */}
      {view === 'categories' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-4">
              <h3 className="text-lg font-semibold mb-4">Expense Categories</h3>
              <form onSubmit={(e) => { e.preventDefault(); if (newCategory.name) createCatMutation.mutate({ ...newCategory, type: 'expense' }); }} className="space-y-3">
                <Input label="Name" value={newCategory.name} onChange={(e) => setNewCategory({...newCategory, name: e.target.value})} />
                <Input label="Icon" value={newCategory.icon} onChange={(e) => setNewCategory({...newCategory, icon: e.target.value})} placeholder="💰" />
                <Input label="Color" type="color" value={newCategory.color} onChange={(e) => setNewCategory({...newCategory, color: e.target.value})} className="h-10" />
                <Button type="submit" disabled={createCatMutation.isPending} variant="primary">Add Category</Button>
              </form>
              <div className="mt-4 space-y-2">
                {expenseCategories.map(c => (
                  <div key={c._id} className="flex items-center gap-3 p-2 bg-[var(--color-surface-2)] rounded-lg">
                    <span className="text-xl">{c.icon}</span>
                    <span className="font-medium">{c.name}</span>
                    <span className="w-4 h-4 rounded" style={{ backgroundColor: c.color }} />
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <h3 className="text-lg font-semibold mb-4">Income Categories</h3>
              <form onSubmit={(e) => { e.preventDefault(); if (newCategory.name) createCatMutation.mutate({ ...newCategory, type: 'income' }); }} className="space-y-3">
                <Input label="Name" value={newCategory.name} onChange={(e) => setNewCategory({...newCategory, name: e.target.value})} />
                <Input label="Icon" value={newCategory.icon} onChange={(e) => setNewCategory({...newCategory, icon: e.target.value})} placeholder="💼" />
                <Input label="Color" type="color" value={newCategory.color} onChange={(e) => setNewCategory({...newCategory, color: e.target.value})} className="h-10" />
                <Button type="submit" disabled={createCatMutation.isPending} variant="primary">Add Category</Button>
              </form>
              <div className="mt-4 space-y-2">
                {incomeCategories.map(c => (
                  <div key={c._id} className="flex items-center gap-3 p-2 bg-[var(--color-surface-2)] rounded-lg">
                    <span className="text-xl">{c.icon}</span>
                    <span className="font-medium">{c.name}</span>
                    <span className="w-4 h-4 rounded" style={{ backgroundColor: c.color }} />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Budgets Tab */}
      {view === 'budgets' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form onSubmit={(e) => { e.preventDefault(); if (newBudget.amount && newBudget.categoryId) createBudgetMutation.mutate({ ...newBudget, amount: parseFloat(newBudget.amount) }); }} className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              <Input label="Category" as="select" value={newBudget.categoryId} onChange={(e) => setNewBudget({...newBudget, categoryId: e.target.value})} required>
                {expenseCategories.map(c => <option key={c._id} value={c._id}>{c.icon} {c.name}</option>)}
              </Input>
              <Input label="Amount" type="number" step="0.01" value={newBudget.amount} onChange={(e) => setNewBudget({...newBudget, amount: e.target.value})} placeholder="0.00" required />
              <select value={newBudget.period} onChange={(e) => setNewBudget({...newBudget, period: e.target.value})} className="min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-2 text-base text-white focus:outline-none focus:border-white sm:text-sm">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <Button type="submit" disabled={createBudgetMutation.isPending} variant="primary">Set Budget</Button>
            </form>
          </Card>

          {budgetsPending ? null : budgetsError ? null : budgets.length === 0 ? (
            <EmptyState icon="📊" title="No budgets set" description="Create a budget to track spending limits" />
          ) : (
            <div className="space-y-3">
              {budgets.map((budget, index) => {
                const statusQuery = budgetStatusQueries[index];
                const status = statusQuery?.data;
                const cat = categories.find(c => c._id === budget.categoryId);
                const pct = status?.percentage ?? 0;
                return (
                  <Card key={budget._id} className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{cat?.icon || '💰'}</span>
                        <span className="font-medium">{cat?.name || 'Budget'}</span>
                      </div>
                      <span className={`text-sm font-semibold ${pct >= 100 ? 'text-[var(--color-danger)]' : pct >= 80 ? 'text-[var(--color-accent)]' : 'text-[var(--color-success)]'}`}>
                        {statusQuery?.isPending ? '…' : statusQuery?.error ? '—' : `${pct.toFixed(0)}%`}
                      </span>
                    </div>
                    {statusQuery?.isPending ? (
                      <p className="text-xs text-[var(--color-muted)]">Loading budget status...</p>
                    ) : statusQuery?.error ? (
                      <p className="text-xs text-[var(--color-danger)]">
                        {getApiErrorMessage(statusQuery.error, 'Could not load budget status.')} <button className="underline" onClick={() => statusQuery.refetch()}>Retry</button>
                      </p>
                    ) : (
                      <ProgressBar value={status?.spent || 0} max={budget.amount} color={pct >= 100 ? 'var(--color-danger)' : pct >= 80 ? 'var(--color-accent)' : 'var(--color-success)'} height="h-2" />
                    )}
                    <div className="mt-1 flex flex-col gap-1 text-xs text-[var(--color-muted)] sm:flex-row sm:justify-between">
                      <span>Spent: {statusQuery?.isPending || statusQuery?.error ? '—' : formatCurrency(status?.spent || 0, settings.currency)}</span>
                      <span>Limit: {formatCurrency(budget.amount, settings.currency)}</span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Savings Tab */}
      {view === 'savings' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form onSubmit={(e) => { e.preventDefault(); if (newSavings.name && newSavings.targetAmount) createSavingsMutation.mutate({ ...newSavings, targetAmount: parseFloat(newSavings.targetAmount) }); }} className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              <Input label="Goal Name" value={newSavings.name} onChange={(e) => setNewSavings({...newSavings, name: e.target.value})} placeholder="Vacation Fund" required />
              <Input label="Target Amount" type="number" step="0.01" value={newSavings.targetAmount} onChange={(e) => setNewSavings({...newSavings, targetAmount: e.target.value})} placeholder="0.00" required />
              <Input label="Current Amount" type="number" step="0.01" value={newSavings.currentAmount} onChange={(e) => setNewSavings({...newSavings, currentAmount: parseFloat(e.target.value)})} placeholder="0.00" />
              <Button type="submit" disabled={createSavingsMutation.isPending} variant="primary">Create Goal</Button>
            </form>
          </Card>

          {savingsPending ? null : savingsError ? null : savingsGoals.length === 0 ? (
            <EmptyState icon="🎯" title="No savings goals" description="Set a target and watch your progress" />
          ) : (
            <div className="space-y-3">
              {savingsGoals.map((goal) => (
                <Card key={goal._id} className="p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="min-w-0 flex-1 break-words font-semibold text-white">{goal.name}</h3>
                    <span className="text-sm text-[var(--color-muted)]">{(goal.currentAmount / goal.targetAmount * 100).toFixed(0)}%</span>
                  </div>
                  <ProgressBar value={goal.currentAmount} max={goal.targetAmount} color="var(--color-success)" height="h-3" />
                  <div className="mt-2 flex flex-col gap-1 text-xs text-[var(--color-muted)] sm:flex-row sm:justify-between">
                    <span>Saved: {formatCurrency(goal.currentAmount, settings.currency)}</span>
                    <span>Target: {formatCurrency(goal.targetAmount, settings.currency)}</span>
                  </div>
                  {goal.isCompleted && <p className="mt-2 text-sm text-[var(--color-success)]">✅ Goal achieved!</p>}
                  {!goal.isCompleted && (
                    <form onSubmit={(e) => { e.preventDefault(); const amount = parseFloat(e.target[0].value); if (amount) addSavingsMutation.mutate({ goalId: goal._id, amount }); }} className="mt-3 flex gap-2">
                      <input type="number" step="0.01" placeholder="Add amount" className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-2 text-base text-white focus:outline-none focus:border-white sm:text-sm" />
                      <Button type="submit" variant="primary" size="sm">Add</Button>
                    </form>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
