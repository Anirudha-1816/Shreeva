import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { goalsApi } from '../../api';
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

function dateForInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function createDraft(goal) {
  return {
    title: goal?.title || '',
    description: goal?.description || '',
    category: goal?.category || 'personal',
    type: goal?.type || 'short',
    targetDate: dateForInput(goal?.targetDate),
    status: goal?.status || 'active',
    progress: goal?.progress ?? 0,
  };
}

function statusClassName(status) {
  if (status === 'achieved') return 'bg-green-500/15 text-green-500';
  if (status === 'paused') return 'bg-yellow-500/15 text-yellow-500';
  return 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]';
}

function statusLabel(status) {
  if (status === 'achieved') return 'Achieved';
  if (status === 'paused') return 'Paused';
  return 'Active';
}

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const [filter, setFilter] = useState('all');
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [draft, setDraft] = useState(() => createDraft());
  const [errorMessage, setErrorMessage] = useState('');
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [milestoneDraft, setMilestoneDraft] = useState({ title: '', targetDate: '' });

  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: ({ signal }) => goalsApi.getAll({}, { signal }),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['goals'] });
  const createMutation = useMutation({
    mutationFn: goalsApi.create,
    onSuccess: invalidate,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => goalsApi.update(id, data),
    onSuccess: invalidate,
  });
  const addMilestoneMutation = useMutation({
    mutationFn: ({ id, data }) => goalsApi.addMilestone(id, data),
    onSuccess: async ({ goal }) => {
      setSelectedGoal(goal);
      setMilestoneDraft({ title: '', targetDate: '' });
      await invalidate();
    },
  });
  const completeMilestoneMutation = useMutation({
    mutationFn: ({ id, milestoneId }) => goalsApi.completeMilestone(id, milestoneId),
    onSuccess: async ({ goal }) => {
      setSelectedGoal(goal);
      setDraft((current) => ({
        ...current,
        progress: goal.progress ?? current.progress,
        status: goal.status ?? current.status,
      }));
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: goalsApi.delete,
    onSuccess: () => {
      invalidate();
      setGoalToDelete(null);
      setSelectedGoal(null);
    },
  });

  const goals = goalsQuery.data || [];
  const visibleGoals = filter === 'all' ? goals : goals.filter((goal) => goal.status === filter);

  const openCreate = () => {
    setSelectedGoal(null);
    setDraft(createDraft());
    setErrorMessage('');
    setIsCreateOpen(true);
  };
  const openGoal = (goal) => {
    setSelectedGoal(goal);
    setDraft(createDraft(goal));
    setErrorMessage('');
    setIsCreateOpen(false);
  };
  const closePanel = () => {
    setSelectedGoal(null);
    setIsCreateOpen(false);
  };
  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };
  const saveGoal = async (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setErrorMessage('Goal title is required.');
      return;
    }
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim(),
      category: draft.category,
      type: draft.type,
      status: draft.status,
      progress: Number(draft.progress) || 0,
      ...(draft.targetDate ? { targetDate: draft.targetDate } : {}),
    };
    try {
      if (selectedGoal) await updateMutation.mutateAsync({ id: selectedGoal._id, data: payload });
      else await createMutation.mutateAsync(payload);
      closePanel();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not save this goal.'));
    }
  };

  if (goalsQuery.isPending) {
    return <QueryLoading label="Loading goals" onRetry={() => goalsQuery.refetch()} />;
  }

  const panelOpen = isCreateOpen || Boolean(selectedGoal);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Goals</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Define milestones and track your long-term progress</p>
        </div>
        <SplitNewButton
          label="New"
          onClick={openCreate}
          options={[{ label: 'New goal with details', onSelect: openCreate }]}
        />
      </header>

      <div role="tablist" aria-label="Goal views" className="flex gap-1 overflow-x-auto border-b border-[var(--color-line)]">
        {[
          ['all', 'All'],
          ['active', 'Active'],
          ['paused', 'Paused'],
          ['achieved', 'Achieved'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`shrink-0 whitespace-nowrap rounded-t-[var(--radius-control)] px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent)] ${
              filter === value
                ? 'border-b-2 border-[var(--color-text)] text-[var(--color-text)]'
                : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {goalsQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(goalsQuery.error, 'Could not load goals.')}{' '}
          <button type="button" className="underline" onClick={() => goalsQuery.refetch()}>Retry</button>
        </p>
      )}

      {visibleGoals.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
          No goals in this view
        </div>
      ) : (
        <>
          <div className="space-y-2 sm:hidden">
            {visibleGoals.map((goal) => (
              <article key={goal._id} className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--color-line)]">
                <div className="flex items-start gap-3 p-3">
                  <button type="button" onClick={() => openGoal(goal)} className="min-w-0 flex-1 text-left">
                    <span className="block break-words font-medium text-[var(--color-text)]">{goal.title}</span>
                    <span className="mt-1 block text-xs capitalize text-[var(--color-muted)]">
                      {goal.category} · {goal.type === 'long' ? 'Long term' : 'Short term'}
                    </span>
                    <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs ${statusClassName(goal.status)}`}>
                      {statusLabel(goal.status)}
                    </span>
                  </button>
                  <RowMenu
                    label={`Actions for ${goal.title}`}
                    items={[
                      { label: 'Open details', onSelect: () => openGoal(goal) },
                      { label: 'Delete goal', danger: true, onSelect: () => setGoalToDelete(goal) },
                    ]}
                  />
                </div>
                <div className="border-t border-[var(--color-line)] px-3 py-2">
                  <div className="mb-1 flex justify-between text-xs text-[var(--color-muted)]">
                    <span>Progress</span>
                    <span>{Math.round(goal.progress || 0)}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${goal.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, Math.max(0, goal.progress || 0))}
                    className="h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]"
                  >
                    <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${Math.min(100, Math.max(0, goal.progress || 0))}%` }} />
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden sm:block">
            <NotionTable tableClassName="min-w-[760px]">
              <TableHeader columns={[
                { id: 'title', label: 'Goal', className: 'min-w-[230px]' },
                { id: 'category', label: 'Category' },
                { id: 'type', label: 'Type' },
                { id: 'status', label: 'Status' },
                { id: 'progress', label: 'Progress', className: 'min-w-[180px]' },
                { id: 'actions', label: '', className: 'w-10' },
              ]} />
              <tbody>
                {visibleGoals.map((goal) => (
                  <motion.tr
                    key={goal._id}
                    initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.16 }}
                    className="group h-[46px] border-b border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)]"
                  >
                    <td className="px-3 py-1.5">
                      <button type="button" onClick={() => openGoal(goal)} className="max-w-full truncate font-medium text-[var(--color-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
                        {goal.title}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-sm capitalize text-[var(--color-muted)]">{goal.category}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-sm text-[var(--color-muted)]">{goal.type === 'long' ? 'Long term' : 'Short term'}</td>
                    <td className="whitespace-nowrap px-3 py-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${statusClassName(goal.status)}`}>
                        {statusLabel(goal.status)}
                      </span>
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                          <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${Math.min(100, Math.max(0, goal.progress || 0))}%` }} />
                        </div>
                        <span className="w-8 text-right text-xs tabular-nums text-[var(--color-muted)]">{Math.round(goal.progress || 0)}%</span>
                      </div>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <RowMenu
                        label={`Actions for ${goal.title}`}
                        items={[
                          { label: 'Open details', onSelect: () => openGoal(goal) },
                          { label: 'Delete goal', danger: true, onSelect: () => setGoalToDelete(goal) },
                        ]}
                      />
                    </td>
                  </motion.tr>
                ))}
              </tbody>
              <CountFooter count={visibleGoals.length} columnCount={6} />
            </NotionTable>
          </div>
        </>
      )}

      {filter !== 'achieved' && (
        <InlineAddRow
          noun="goal"
          placeholder="Goal title"
          onSubmit={(title) => createMutation.mutateAsync({ title, category: 'personal', type: 'short' })}
          formatErrorMessage={(error) => getApiErrorMessage(error, 'Could not add goal.')}
        />
      )}

      <DetailPanel
        open={panelOpen}
        title={selectedGoal ? 'Goal details' : 'New goal'}
        onClose={closePanel}
        footer={(
          <>
            <Button type="button" variant="secondary" onClick={closePanel}>Cancel</Button>
            <ProgressButton type="submit" form="goal-detail-form" pending={createMutation.isPending || updateMutation.isPending}>
              {selectedGoal ? 'Save changes' : 'Create goal'}
            </ProgressButton>
          </>
        )}
      >
        <form id="goal-detail-form" onSubmit={saveGoal} className="space-y-6">
          <input
            autoFocus
            aria-label="Goal title"
            value={draft.title}
            onChange={(event) => updateDraft('title', event.target.value)}
            placeholder="Untitled"
            className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] hover:border-[var(--color-line)] focus:border-[var(--color-line)]"
          />
          <PropertyList>
            <PropertyRow label="Description">
              <textarea value={draft.description} onChange={(event) => updateDraft('description', event.target.value)} rows={3} placeholder="Add context" className={`${inputClassName} resize-none`} />
            </PropertyRow>
            <PropertyRow label="Category">
              <select value={draft.category} onChange={(event) => updateDraft('category', event.target.value)} className={inputClassName}>
                {['health', 'career', 'finance', 'learning', 'relationships', 'personal'].map((category) => (
                  <option key={category} value={category}>{category[0].toUpperCase() + category.slice(1)}</option>
                ))}
              </select>
            </PropertyRow>
            <PropertyRow label="Type">
              <select value={draft.type} onChange={(event) => updateDraft('type', event.target.value)} className={inputClassName}>
                <option value="short">Short term</option>
                <option value="long">Long term</option>
              </select>
            </PropertyRow>
            <PropertyRow label="Status">
              <select value={draft.status} onChange={(event) => updateDraft('status', event.target.value)} className={inputClassName}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="achieved">Achieved</option>
              </select>
            </PropertyRow>
            <PropertyRow label="Target date">
              <input type="date" value={draft.targetDate} onChange={(event) => updateDraft('targetDate', event.target.value)} className={inputClassName} />
            </PropertyRow>
            <PropertyRow label="Progress">
              <input type="number" min="0" max="100" value={draft.progress} onChange={(event) => updateDraft('progress', event.target.value)} className={inputClassName} />
            </PropertyRow>
          </PropertyList>
          {errorMessage && <p role="alert" className="text-sm text-[var(--color-danger)]">{errorMessage}</p>}
        </form>
            {selectedGoal && (
              <section aria-labelledby="goal-milestones-title" className="mt-6 space-y-4 border-t border-[var(--color-line)] pt-5">
                <div>
                  <h3 id="goal-milestones-title" className="text-sm font-semibold text-[var(--color-text)]">Milestones</h3>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">Add steps and mark them complete as you progress.</p>
                </div>
                {(selectedGoal.milestones || []).length === 0 ? (
                  <p className="text-sm text-[var(--color-muted)]">No milestones yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedGoal.milestones.map((milestone) => (
                      <li key={milestone._id} className="flex items-start gap-3 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3">
                        <input
                          type="checkbox"
                          checked={Boolean(milestone.isCompleted)}
                          disabled={milestone.isCompleted || completeMilestoneMutation.isPending}
                          aria-busy={completeMilestoneMutation.isPending && completeMilestoneMutation.variables?.milestoneId === milestone._id}
                          onChange={() => completeMilestoneMutation.mutate({
                            id: selectedGoal._id,
                            milestoneId: milestone._id,
                          })}
                          aria-label={`Complete milestone: ${milestone.title}`}
                          className="mt-1 accent-[var(--color-accent)]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className={`break-words text-sm ${milestone.isCompleted ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>
                            {milestone.title}
                            {completeMilestoneMutation.isPending && completeMilestoneMutation.variables?.milestoneId === milestone._id && (
                              <span className="ml-2 text-xs text-[var(--color-muted)]">Saving…</span>
                            )}
                          </p>
                          {milestone.targetDate && (
                            <p className="mt-1 text-xs text-[var(--color-muted)]">
                              Target {dateForInput(milestone.targetDate)}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    addMilestoneMutation.mutate({
                      id: selectedGoal._id,
                      data: {
                        title: milestoneDraft.title.trim(),
                        ...(milestoneDraft.targetDate ? { targetDate: milestoneDraft.targetDate } : {}),
                      },
                    });
                  }}
                  className="space-y-3"
                >
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--color-muted)]">New milestone</span>
                    <input
                      value={milestoneDraft.title}
                      onChange={(event) => setMilestoneDraft((current) => ({ ...current, title: event.target.value }))}
                      placeholder="For example, finish the first chapter"
                      className={inputClassName}
                      required
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--color-muted)]">Target date (optional)</span>
                    <input
                      type="date"
                      value={milestoneDraft.targetDate}
                      onChange={(event) => setMilestoneDraft((current) => ({ ...current, targetDate: event.target.value }))}
                      className={inputClassName}
                    />
                  </label>
                  {addMilestoneMutation.error && (
                    <p role="alert" className="text-sm text-[var(--color-danger)]">
                      {getApiErrorMessage(addMilestoneMutation.error, 'Could not add this milestone.')}
                    </p>
                  )}
                  {completeMilestoneMutation.error && (
                    <p role="alert" className="text-sm text-[var(--color-danger)]">
                      {getApiErrorMessage(completeMilestoneMutation.error, 'Could not complete this milestone.')}
                    </p>
                  )}
                  <ProgressButton
                    type="submit"
                    size="sm"
                    pending={addMilestoneMutation.isPending}
                    disabled={!milestoneDraft.title.trim()}
                  >
                    Add milestone
                  </ProgressButton>
                </form>
              </section>
            )}
      </DetailPanel>

      <ConfirmModal
        isOpen={Boolean(goalToDelete)}
        title="Delete goal?"
        message={`Delete "${goalToDelete?.title}" and its milestones? This action cannot be undone.`}
        confirmText="Delete"
        loadingText="Deleting..."
        error={deleteMutation.error ? getApiErrorMessage(deleteMutation.error, 'Could not delete this goal.') : undefined}
        onConfirm={() => deleteMutation.mutate(goalToDelete._id)}
        onCancel={() => setGoalToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
