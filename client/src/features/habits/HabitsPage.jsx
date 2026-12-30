import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { habitsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import {
  CountFooter,
  DetailPanel,
  InlineAddRow,
  NotionTable,
  PropertyList,
  PropertyRow,
  RowMenu,
  SplitNewButton,
  TableHeader,
} from '../../Components/Notion';
import { ProgressButton } from '../../motion/ProgressButton';

const inputClassName = 'w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1.5 text-sm text-[var(--color-text)] outline-none hover:border-[var(--color-line)] focus:border-[var(--color-line)] focus:bg-[var(--color-hover)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]';

function todayText(value) {
  if (!value) return false;
  return new Date(value).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
}

function createDraft(habit) {
  return {
    name: habit?.name || '',
    description: habit?.description || '',
    type: habit?.type || 'build',
    frequency: habit?.frequency || 'daily',
    target: habit?.target || habit?.daysPerWeek || 1,
    specificDays: habit?.specificDays || [],
    reminderEnabled: Boolean(habit?.reminderEnabled),
    reminderTime: habit?.reminderTime || '',
  };
}

export default function HabitsPage() {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const [selectedHabit, setSelectedHabit] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [draft, setDraft] = useState(() => createDraft());
  const [errorMessage, setErrorMessage] = useState('');
  const [habitToDelete, setHabitToDelete] = useState(null);

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: ({ signal }) => habitsApi.getAll({ signal }),
  });
  const todayQuery = useQuery({
    queryKey: ['habits', 'today-count'],
    queryFn: ({ signal }) => habitsApi.getTodaysCount({ signal }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['habits'] });
    queryClient.invalidateQueries({ queryKey: ['habits', 'today-count'] });
  };
  const createMutation = useMutation({
    mutationFn: (data) => habitsApi.create(data),
    onSuccess: invalidate,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => habitsApi.update(id, data),
    onSuccess: invalidate,
  });
  const logMutation = useMutation({
    mutationFn: (id) => habitsApi.log(id),
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => habitsApi.delete(id),
    onSuccess: () => {
      invalidate();
      setHabitToDelete(null);
      setSelectedHabit(null);
    },
  });

  const habits = habitsQuery.data || [];
  const completedToday = todayQuery.data?.count || 0;

  const openCreate = () => {
    setSelectedHabit(null);
    setDraft(createDraft());
    setErrorMessage('');
    setIsCreateOpen(true);
  };
  const openHabit = (habit) => {
    setSelectedHabit(habit);
    setDraft(createDraft(habit));
    setErrorMessage('');
    setIsCreateOpen(false);
  };
  const closePanel = () => {
    setSelectedHabit(null);
    setIsCreateOpen(false);
  };
  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };
  const saveDetails = async (event) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setErrorMessage('Habit name is required.');
      return;
    }
    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      type: draft.type,
      frequency: draft.frequency,
      target: draft.frequency === 'x_times_week' ? Number(draft.target) || 1 : 1,
      daysPerWeek: draft.frequency === 'x_times_week' ? Number(draft.target) || 1 : 7,
      specificDays: draft.frequency === 'specific_days' ? draft.specificDays : [],
      reminderEnabled: draft.reminderEnabled,
      reminderTime: draft.reminderEnabled ? draft.reminderTime : undefined,
    };
    try {
      if (selectedHabit) await updateMutation.mutateAsync({ id: selectedHabit._id, data: payload });
      else await createMutation.mutateAsync(payload);
      closePanel();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not save this habit.'));
    }
  };

  if (habitsQuery.isPending) {
    return <QueryLoading label="Loading habits" onRetry={() => habitsQuery.refetch()} />;
  }

  const panelOpen = isCreateOpen || Boolean(selectedHabit);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Habits</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Build consistency, one day at a time</p>
        </div>
        <SplitNewButton
          label="New"
          onClick={openCreate}
          options={[{ label: 'New habit with details', onSelect: openCreate }]}
        />
      </header>

      {logMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(logMutation.error, 'Could not log this habit.')}
        </p>
      )}

      <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-line)] px-3 py-2.5">
        <span className="text-sm text-[var(--color-muted)]">Daily progress</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
          <div
            className="h-full rounded-full bg-[var(--color-accent)] transition-[width] motion-reduce:transition-none"
            style={{ width: `${habits.length ? Math.min(100, (completedToday / habits.length) * 100) : 0}%` }}
          />
        </div>
        <span className="text-sm font-medium text-[var(--color-text)]">{todayQuery.isPending ? '…' : completedToday}/{habits.length}</span>
      </div>

      {todayQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(todayQuery.error, "Could not load today's habit count.")}{' '}
          <button type="button" className="underline" onClick={() => todayQuery.refetch()}>Retry</button>
        </p>
      )}
      {habitsQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(habitsQuery.error, 'Could not load habits.')}</p>
      )}

      {habits.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
          No habits yet
        </div>
      ) : (
        <>
          <p className="text-xs text-[var(--color-faint)] sm:hidden">{habits.length} habits</p>
          <div className="space-y-2 sm:hidden">
            {habits.map((habit) => (
              <article
                key={habit._id}
                className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-surface)] p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openHabit(habit)}
                    className="min-h-11 min-w-0 flex-1 break-words text-left font-medium text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                  >
                    {habit.name}
                  </button>
                  <RowMenu
                    label={`Actions for ${habit.name}`}
                    items={[
                      { label: 'Open details', onSelect: () => openHabit(habit) },
                      { label: 'Delete habit', danger: true, onSelect: () => setHabitToDelete(habit) },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
                  <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1">
                    {habit.type === 'quit' ? 'Quit' : 'Build'}
                  </span>
                  <span>{habit.streak || 0} day streak</span>
                  <span>{habit.streakFreezeRemaining || 0} freezes left</span>
                  <Button
                    type="button"
                    size="sm"
                    variant={todayText(habit.lastCompletedDate) ? 'secondary' : 'accent'}
                    pending={logMutation.isPending && logMutation.variables === habit._id}
                    pendingText="Logging…"
                    disabled={todayText(habit.lastCompletedDate)}
                    onClick={() => logMutation.mutate(habit._id)}
                    className="ml-auto"
                  >
                    {todayText(habit.lastCompletedDate) ? 'Logged' : 'Log'}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        <NotionTable className="hidden sm:block" tableClassName="min-w-[680px]">
          <TableHeader columns={[
            { id: 'name', label: 'Habit', className: 'min-w-[220px]' },
            { id: 'type', label: 'Type' },
            { id: 'streak', label: 'Streak' },
            { id: 'freeze', label: 'Freeze' },
            { id: 'today', label: 'Today' },
            { id: 'actions', label: '', className: 'w-10' },
          ]} />
          <tbody>
            {habits.map((habit) => (
              <motion.tr
                key={habit._id}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.16 }}
                className="group h-[46px] border-b border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)]"
              >
                <td className="px-3 py-1.5">
                  <button type="button" onClick={() => openHabit(habit)} className="max-w-full truncate font-medium text-[var(--color-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
                    {habit.name}
                  </button>
                </td>
                <td className="whitespace-nowrap px-3 py-1.5 text-[var(--color-muted)]">{habit.type === 'quit' ? 'Quit' : 'Build'}</td>
                <td className="whitespace-nowrap px-3 py-1.5 text-[var(--color-text)]">{habit.streak || 0} days</td>
                <td className="whitespace-nowrap px-3 py-1.5 text-[var(--color-muted)]">{habit.streakFreezeRemaining || 0}</td>
                <td className="px-3 py-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={todayText(habit.lastCompletedDate) ? 'secondary' : 'accent'}
                    pending={logMutation.isPending && logMutation.variables === habit._id}
                    pendingText="Logging…"
                    disabled={todayText(habit.lastCompletedDate)}
                    onClick={() => logMutation.mutate(habit._id)}
                  >
                    {todayText(habit.lastCompletedDate) ? 'Logged' : 'Log'}
                  </Button>
                </td>
                <td className="px-2 py-1.5 text-right">
                  <RowMenu
                    label={`Actions for ${habit.name}`}
                    items={[
                      { label: 'Open details', onSelect: () => openHabit(habit) },
                      { label: 'Delete habit', danger: true, onSelect: () => setHabitToDelete(habit) },
                    ]}
                  />
                </td>
              </motion.tr>
            ))}
          </tbody>
          <CountFooter count={habits.length} columnCount={6} />
        </NotionTable>
        </>
      )}

      {habits.length > 0 && (
        <InlineAddRow
          noun="habit"
          placeholder="Habit name"
          onSubmit={(name) => createMutation.mutateAsync({ name, type: 'build', frequency: 'daily', target: 1 })}
          formatErrorMessage={(error) => getApiErrorMessage(error, 'Could not add habit.')}
        />
      )}

      <DetailPanel
        open={panelOpen}
        title={selectedHabit ? 'Habit details' : 'New habit'}
        onClose={closePanel}
        footer={(
          <>
            <Button type="button" variant="secondary" onClick={closePanel}>Cancel</Button>
            <ProgressButton type="submit" form="habit-detail-form" pending={createMutation.isPending || updateMutation.isPending}>
              {selectedHabit ? 'Save changes' : 'Create habit'}
            </ProgressButton>
          </>
        )}
      >
        <form id="habit-detail-form" onSubmit={saveDetails} className="space-y-6">
          <input
            autoFocus
            aria-label="Habit name"
            value={draft.name}
            onChange={(event) => updateDraft('name', event.target.value)}
            placeholder="Untitled"
            className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] hover:border-[var(--color-line)] focus:border-[var(--color-line)]"
          />
          <PropertyList>
            <PropertyRow label="Description">
              <textarea value={draft.description} onChange={(event) => updateDraft('description', event.target.value)} rows={3} placeholder="Add context" className={`${inputClassName} resize-none`} />
            </PropertyRow>
            <PropertyRow label="Type">
              <select value={draft.type} onChange={(event) => updateDraft('type', event.target.value)} className={inputClassName}>
                <option value="build">Build</option>
                <option value="quit">Quit</option>
              </select>
            </PropertyRow>
            <PropertyRow label="Frequency">
              <select value={draft.frequency} onChange={(event) => updateDraft('frequency', event.target.value)} className={inputClassName}>
                <option value="daily">Daily</option>
                <option value="x_times_week">Times per week</option>
                <option value="specific_days">Specific days</option>
              </select>
            </PropertyRow>
            {draft.frequency === 'x_times_week' && (
              <PropertyRow label="Completions per week">
                <input
                  type="number"
                  min="1"
                  max="7"
                  value={draft.target}
                  onChange={(event) => updateDraft('target', event.target.value)}
                  className={inputClassName}
                  required
                />
              </PropertyRow>
            )}
            {draft.frequency === 'specific_days' && (
              <PropertyRow label="Scheduled days">
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                  {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => (
                    <label key={day} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-hover)]">
                      <input
                        type="checkbox"
                        checked={draft.specificDays.includes(index)}
                        onChange={(event) => updateDraft(
                          'specificDays',
                          event.target.checked
                            ? [...draft.specificDays, index]
                            : draft.specificDays.filter((selectedDay) => selectedDay !== index)
                        )}
                        className="accent-[var(--color-accent)]"
                      />
                      {day}
                    </label>
                  ))}
                </div>
              </PropertyRow>
            )}
            <PropertyRow label="Reminder">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={draft.reminderEnabled} onChange={(event) => updateDraft('reminderEnabled', event.target.checked)} className="accent-[var(--color-accent)]" />
                <input type="time" value={draft.reminderTime} disabled={!draft.reminderEnabled} onChange={(event) => updateDraft('reminderTime', event.target.value)} className={inputClassName} />
              </div>
            </PropertyRow>
          </PropertyList>
          {errorMessage && <p role="alert" className="text-sm text-[var(--color-danger)]">{errorMessage}</p>}
        </form>
      </DetailPanel>

      <ConfirmModal
        isOpen={Boolean(habitToDelete)}
        title="Delete habit?"
        message={`Delete "${habitToDelete?.name}" and its history? This action cannot be undone.`}
        confirmText="Delete"
        loadingText="Deleting..."
        error={deleteMutation.error ? getApiErrorMessage(deleteMutation.error, 'Could not delete this habit.') : undefined}
        onConfirm={() => deleteMutation.mutate(habitToDelete._id)}
        onCancel={() => setHabitToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
