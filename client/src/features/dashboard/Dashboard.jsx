import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, tasksApi, habitsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { ProgressBar } from '../../Components/ProgressBar';
import { formatCurrency } from '../../utils/formatCurrency';

export default function Dashboard() {
  const { data, isPending: summaryPending, error: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => dashboardApi.getSummary({ signal }),
  });

  const {
    data: tasks = [],
    isPending: tasksPending,
    error: tasksError,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ['tasks', 'today'],
    queryFn: ({ signal }) => tasksApi.getToday({}, { signal }),
  });

  const {
    data: habits = [],
    isPending: habitsPending,
    error: habitsError,
    refetch: refetchHabits,
  } = useQuery({
    queryKey: ['habits'],
    queryFn: ({ signal }) => habitsApi.getAll({ signal }),
  });

  if (summaryPending) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (summaryError || !data) {
    return (
      <div className="text-center py-8 text-[var(--color-danger)]">
        <p>{getApiErrorMessage(summaryError, 'Could not load your dashboard.')}</p>
        <button className="mt-2 underline" onClick={() => refetchSummary()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Dashboard</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">Overview of your activity and daily progress</p>
      </header>

      {/* Daily XP Card */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs text-[var(--color-muted)] uppercase">Daily XP</div>
            <div className="text-2xl font-bold font-display text-white">
              {(data.xp?.todaysXp ?? 0)}/{(data.xp?.todaysXp ?? 0) + (data.xp?.remainingXpToday ?? 0)} XP
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--color-muted)] uppercase">Level</div>
            <div className="font-bold text-[var(--color-accent)]">
              {data.xp?.level ?? 0} {data.xp?.rank ?? ''}
            </div>
          </div>
        </div>
        <ProgressBar value={data.xp?.todaysXp ?? 0} max={(data.xp?.todaysXp ?? 0) + (data.xp?.remainingXpToday ?? 0)} />
        <div className="mt-2 text-xs text-[var(--color-faint)]">
          {data.xp?.totalXp ?? 0} XP earned overall · {data.xp?.remainingXpToday ?? 0} XP available today
        </div>
      </Card>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-white">{data.tasks.completed}/{data.tasks.total}</div>
          <div className="text-xs text-[var(--color-muted)] mt-1">Tasks completed today</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-white">{data.habits.completed}/{data.habits.total}</div>
          <div className="text-xs text-[var(--color-muted)] mt-1">Habits logged today</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-white">
            {formatCurrency(data.spentToday, data.currency)}
          </div>
          <div className="text-xs text-[var(--color-muted)] mt-1">Spent today</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-white">
            {data.latestSleep ? `${data.latestSleep.duration}h` : '—'}
          </div>
          <div className="text-xs text-[var(--color-muted)] mt-1">
            {data.latestSleep ? 'Most recent sleep' : 'No sleep logged'}
          </div>
        </Card>
      </div>

      {/* Activity Overview */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="p-4">
          <h3 className="font-semibold text-white mb-3 flex items-center justify-between">
            <span>Today's Tasks</span>
            <span className="text-xs text-[var(--color-muted)]">{tasks.length} total</span>
          </h3>
          <div className="space-y-2">
            {tasksError ? (
              <p className="text-xs text-[var(--color-danger)]">{getApiErrorMessage(tasksError, 'Could not load tasks.')} <button className="underline" onClick={() => refetchTasks()}>Retry</button></p>
            ) : tasksPending ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-4">Loading tasks...</p>
            ) : tasks.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-4">No tasks set for today</p>
            ) : (
              tasks.map(t => (
                <div key={t._id} className="flex justify-between items-center p-2 rounded bg-[var(--color-surface-2)]">
                  <span className={`text-sm ${t.status === 'done' ? 'line-through text-[var(--color-muted)]' : 'text-white'}`}>{t.title}</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${t.status === 'done' ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]' : 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'}`}>
                    {t.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="font-semibold text-white mb-3 flex items-center justify-between">
            <span>Active Habits</span>
            <span className="text-xs text-[var(--color-muted)]">{habits.length} total</span>
          </h3>
          <div className="space-y-2">
            {habitsError ? (
              <p className="text-xs text-[var(--color-danger)]">{getApiErrorMessage(habitsError, 'Could not load habits.')} <button className="underline" onClick={() => refetchHabits()}>Retry</button></p>
            ) : habitsPending ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-4">Loading habits...</p>
            ) : habits.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-4">No habits set up</p>
            ) : (
              habits.slice(0, 5).map(h => (
                <div key={h._id} className="flex justify-between items-center p-2 rounded bg-[var(--color-surface-2)]">
                  <span className="text-sm text-white">{h.name}</span>
                  <span className="text-xs text-[var(--color-accent)] font-medium">🔥 {h.streak || 0} days</span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}