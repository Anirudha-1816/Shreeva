import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { EmptyState } from '../../Components/EmptyState';

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('today');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [taskToDelete, setTaskToDelete] = useState(null);

  const { data: tasks = [], isPending, error, refetch } = useQuery({
    queryKey: ['tasks', filter],
    queryFn: async ({ signal }) => {
      if (filter === 'today') return tasksApi.getToday({}, { signal });
      if (filter === 'overdue') return tasksApi.getOverdue({ signal });
      const result = await tasksApi.getAll({ status: filter === 'all' ? undefined : filter }, { signal });
      return result.tasks || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: (title) => tasksApi.create({ title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setNewTaskTitle('');
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id) => tasksApi.complete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => tasksApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setTaskToDelete(null);
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (newTaskTitle.trim()) createMutation.mutate(newTaskTitle.trim());
  };

  if (isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Tasks</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">Manage your work and priorities</p>
      </header>

      {(createMutation.error || completeMutation.error || deleteMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(createMutation.error || completeMutation.error || deleteMutation.error).response?.data?.message || 'Could not update tasks'}
        </p>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 border-b border-[var(--color-line)] pb-2">
        {['today', 'all', 'overdue', 'todo', 'in_progress', 'done'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              filter === f
                ? 'bg-[var(--color-accent)] text-black'
                : 'text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-surface-2)]'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1).replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Add task form */}
      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            placeholder="New task..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            className="flex-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white placeholder-[var(--color-faint)] focus:outline-none focus:border-white"
          />
          <Button type="submit" disabled={!newTaskTitle.trim() || createMutation.isPending} variant="primary">
            {createMutation.isPending ? 'Adding...' : 'Add Task'}
          </Button>
        </form>
      </Card>

      {/* Tasks list */}
      {error ? (
        <div className="text-center py-8 text-[var(--color-danger)]">
          <p>{getApiErrorMessage(error, 'Could not load tasks.')}</p>
          <Button variant="secondary" className="mt-2" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon="✅"
          title="No tasks yet"
          description="Add your first task to get started"
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <Card key={task._id} className="flex items-start justify-between p-4">
              <div className="flex-1">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={task.status === 'done'}
                    disabled={task.status === 'done'}
                    onChange={() => completeMutation.mutate(task._id)}
                    className="w-4 h-4 accent-[var(--color-accent)] disabled:cursor-not-allowed"
                  />
                  <span className={task.status === 'done' ? 'line-through text-[var(--color-muted)]' : ''}>
                    {task.title}
                  </span>
                </label>
                {(task.priority === 'high' || task.dueDate) && (
                  <div className="flex items-center gap-4 mt-2 text-xs text-[var(--color-muted)]">
                    {task.priority === 'high' && <span className="text-[var(--color-danger)]">High Priority</span>}
                    {task.dueDate && (
                      <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                    )}
                  </div>
                )}
              </div>
              <button
                onClick={() => setTaskToDelete(task)}
                disabled={deleteMutation.isPending}
                className="p-2 rounded-lg hover:bg-[var(--color-danger)]/20 text-[var(--color-danger)] disabled:opacity-50"
                aria-label="Delete task"
              >
                🗑️
              </button>
            </Card>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete task?"
        message={`Delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        onConfirm={() => deleteMutation.mutate(taskToDelete._id)}
        onCancel={() => setTaskToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}