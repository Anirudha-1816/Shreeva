import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { habitsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { EmptyState } from '../../Components/EmptyState';
import { ProgressBar } from '../../Components/ProgressBar';

export default function HabitsPage() {
  const queryClient = useQueryClient();
  const [newHabitName, setNewHabitName] = useState('');
  const [habitToDelete, setHabitToDelete] = useState(null);

  const { data: habits = [], isPending, error, refetch } = useQuery({
    queryKey: ['habits'],
    queryFn: ({ signal }) => habitsApi.getAll({ signal }),
  });

  const {
    data: todaysCount = { count: 0 },
    isPending: todaysCountPending,
    error: todaysCountError,
    refetch: refetchTodaysCount,
  } = useQuery({
    queryKey: ['habits', 'today-count'],
    queryFn: ({ signal }) => habitsApi.getTodaysCount({ signal }),
  });

  const createMutation = useMutation({
    mutationFn: (name) => habitsApi.create({ name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      setNewHabitName('');
    },
  });

  const logMutation = useMutation({
    mutationFn: (habitId) => habitsApi.log(habitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['habits', 'today-count'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (habitId) => habitsApi.delete(habitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      setHabitToDelete(null);
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (newHabitName.trim()) createMutation.mutate(newHabitName.trim());
  };

  if (isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const completedToday = todaysCountPending || todaysCountError ? null : (todaysCount.count || 0);

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-display text-white">Habits</h1>
            <p className="text-[var(--color-muted)] text-sm mt-1">Build consistency, one day at a time</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold font-display text-[var(--color-accent)]">{todaysCountPending ? '…' : completedToday ?? '—'}/{habits.length}</div>
            <div className="text-xs text-[var(--color-muted)]">Completed today</div>
          </div>
        </div>
      </header>

      {(createMutation.error || logMutation.error || deleteMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(createMutation.error || logMutation.error || deleteMutation.error).response?.data?.message || 'Could not update habits'}
        </p>
      )}
      {todaysCountError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(todaysCountError, "Could not load today's habit count.")} <button className="underline" onClick={() => refetchTodaysCount()}>Retry</button>
        </p>
      )}

      {/* Progress bar */}
      {habits.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[var(--color-muted)]">Daily Progress</span>
            <span className="font-medium text-white">{completedToday}/{habits.length}</span>
          </div>
          <ProgressBar value={completedToday} max={habits.length} color="var(--color-accent)" height="h-3" />
        </Card>
      )}

      {/* Add habit form */}
      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            placeholder="New habit..."
            value={newHabitName}
            onChange={(e) => setNewHabitName(e.target.value)}
            className="flex-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white placeholder-[var(--color-faint)] focus:outline-none focus:border-white"
          />
          <Button type="submit" disabled={!newHabitName.trim() || createMutation.isPending} variant="primary">
            {createMutation.isPending ? 'Adding...' : 'Add Habit'}
          </Button>
        </form>
      </Card>

      {/* Habits list */}
      {error ? (
        <div className="text-center py-8 text-[var(--color-danger)]">
          <p>{getApiErrorMessage(error, 'Could not load habits.')}</p>
          <Button variant="secondary" className="mt-2" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : habits.length === 0 ? (
        <EmptyState
          icon="🎯"
          title="No habits yet"
          description="Add your first habit to start building streaks"
        />
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => {
            const alreadyLogged = habit.lastCompletedDate
              && new Date(habit.lastCompletedDate).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
            return (
              <Card key={habit._id} className="flex items-center justify-between p-4">
                <div className="flex-1">
                  <h3 className="font-medium text-white">{habit.name}</h3>
                  <div className="flex items-center gap-4 mt-2 text-xs text-[var(--color-muted)]">
                    <span>🔥 Streak: {habit.streak || 0}</span>
                    <span>❄️ Freeze: {habit.streakFreezeRemaining || 0}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => logMutation.mutate(habit._id)}
                    disabled={alreadyLogged || logMutation.isPending}
                    variant="accent"
                    size="sm"
                  >
                    {alreadyLogged ? '✓ Logged' : 'Log'}
                  </Button>
                  <button
                    onClick={() => setHabitToDelete(habit)}
                    disabled={deleteMutation.isPending}
                    className="p-2 rounded-lg hover:bg-[var(--color-danger)]/20 text-[var(--color-danger)] disabled:opacity-50"
                    aria-label="Delete habit"
                  >
                    🗑️
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(habitToDelete)}
        title="Delete habit?"
        message={`Delete "${habitToDelete?.name}" and its history? This action cannot be undone.`}
        confirmText="Delete"
        onConfirm={() => deleteMutation.mutate(habitToDelete._id)}
        onCancel={() => setHabitToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}