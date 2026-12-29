import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { goalsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import {
  DetailPanel,
  InlineAddRow,
  PropertyList,
  PropertyRow,
} from '../../Components/Notion';
import { ProgressButton } from '../../motion/ProgressButton';
import { TaskTimeLeft } from './TaskTimeLeft.jsx';

const inputClassName = 'w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1.5 text-sm text-[var(--color-text)] outline-none transition-colors hover:border-[var(--color-line)] focus:border-[var(--color-line)] focus:bg-[var(--color-hover)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] motion-reduce:transition-none';

function formatDateForInput(value) {
  if (!value) return '';
  const text = String(value);
  const dateOnly = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnly) return dateOnly[1];
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(value, includeTime = false) {
  if (!value) return 'Not set';
  const dateOnly = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnly && !String(value).includes('T')) {
    const [year, month, day] = dateOnly[1].split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (dateOnly && String(value).includes('T') && !includeTime) {
    const [year, month, day] = dateOnly[1].split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

function formatDueTime(value) {
  if (!value) return 'Not set';
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = match[2];
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${period}`;
}

function formatStatus(status) {
  if (status === 'done') return 'Completed';
  if (status === 'in_progress') return 'In progress';
  return 'To-do';
}

function formatPriority(priority) {
  if (priority === 'high') return 'High';
  if (priority === 'low') return 'Low';
  return 'Medium';
}

function DetailIcon({ type }) {
  const paths = {
    status: <><circle cx="8" cy="8" r="5.5" /><path d="m5.5 8 1.7 1.7 3.3-3.4" /></>,
    priority: <><path d="M4 13V3m.5.5h7l-2 2.5 2 2.5h-7" /></>,
    date: <><rect x="2.5" y="3.5" width="11" height="9.5" rx="1.5" /><path d="M5 2v3m6-3v3M2.5 7h11" /></>,
    time: <><circle cx="8" cy="8" r="5.5" /><path d="M8 4.5V8l2.5 1.5" /></>,
    goal: <><path d="M8 2.5a5.5 5.5 0 1 0 5.5 5.5A5.5 5.5 0 0 0 8 2.5Z" /><circle cx="8" cy="8" r="2" /></>,
    tags: <><path d="M2.5 8.2V3.5h4.7l6.3 6.3-3.7 3.7Z" /><circle cx="5.2" cy="5.8" r=".75" /></>,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-[var(--color-muted)]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      {paths[type]}
    </svg>
  );
}

function createDraft(task, initialTaskType = '') {
  const goalId = typeof task?.goalId === 'object'
    ? task.goalId?._id || ''
    : task?.goalId || '';
  return {
    title: task?.title || '',
    taskType: task?.taskType || initialTaskType,
    notes: task?.notes || '',
    dueDate: formatDateForInput(task?.dueDate),
    dueTime: task?.dueTime || '',
    priority: task?.priority || 'medium',
    status: task?.status || 'todo',
    tagsText: task?.tags?.join(', ') || '',
    subtasks: (task?.subtasks || []).map((subtask) => ({
      _id: subtask._id,
      title: subtask.title,
      description: subtask.description || '',
      dueDate: formatDateForInput(subtask.dueDate),
      dueTime: subtask.dueTime || '',
      completed: Boolean(subtask.completed),
    })),
    recurringEnabled: Boolean(task?.recurring?.enabled),
    recurringFrequency: task?.recurring?.frequency || 'daily',
    recurringUntil: formatDateForInput(task?.recurring?.until),
    goalId: goalId ? String(goalId) : '',
  };
}

function cleanTags(tagsText) {
  return tagsText.split(',').map((tag) => tag.trim()).filter(Boolean);
}

function makePayload(draft, task) {
  const title = draft.title.trim();
  const tags = cleanTags(draft.tagsText);
  const subtasks = draft.subtasks.map(({ title: subtaskTitle, description, dueDate, dueTime }) => ({
    title: subtaskTitle.trim(),
    ...(description.trim() ? { description: description.trim() } : {}),
    ...(dueDate ? { dueDate } : {}),
    ...(dueTime ? { dueTime } : {}),
  }));
  const recurring = {
    enabled: draft.recurringEnabled,
    frequency: draft.recurringFrequency,
    ...(draft.recurringUntil ? { until: draft.recurringUntil } : {}),
  };

  if (!task) {
    const payload = { title, taskType: draft.taskType };
    if (draft.notes.trim()) payload.notes = draft.notes.trim();
    if (draft.dueDate) payload.dueDate = draft.dueDate;
    if (draft.dueTime) payload.dueTime = draft.dueTime;
    if (draft.priority !== 'medium') payload.priority = draft.priority;
    if (tags.length) payload.tags = tags;
    if (draft.taskType === 'complex' && subtasks.length) payload.subtasks = subtasks;
    if (recurring.enabled || recurring.frequency !== 'daily' || recurring.until) payload.recurring = recurring;
    if (draft.goalId) payload.goalId = draft.goalId;
    return payload;
  }

  return {
    title,
    notes: draft.notes.trim() || null,
    dueDate: draft.dueDate || null,
    dueTime: draft.dueTime || null,
    priority: draft.priority,
    ...(task.taskType === 'complex' || task.status === 'done' ? {} : { status: draft.status }),
    tags,
    recurring,
    goalId: draft.goalId || null,
  };
}

export function TaskDetailPanel({
  open,
  task,
  taskLoading = false,
  taskError = null,
  onRetry,
  onClose,
  onSave,
  onSaved,
  onToggleCompletion,
  onAddSubtask,
  onUpdateSubtask,
  onDeleteSubtask,
  onError,
  isPending = false,
  isCompleting = false,
  isSubtaskPending = false,
  initialTaskType = '',
  initialMode = 'view',
}) {
  const [mode, setMode] = useState(task ? initialMode : 'create');
  const [draft, setDraft] = useState(() => createDraft(task, initialTaskType));
  const [baseline, setBaseline] = useState(() => createDraft(task, initialTaskType));
  const [errorMessage, setErrorMessage] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [editingSubtaskId, setEditingSubtaskId] = useState('');
  const [editSubtaskDraft, setEditSubtaskDraft] = useState(null);
  const [subtaskToDelete, setSubtaskToDelete] = useState(null);
  const [newSubtask, setNewSubtask] = useState({ title: '', description: '', dueDate: '', dueTime: '' });
  const titleInputRef = useRef(null);
  const isCreate = !task;

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', 'options'],
    queryFn: ({ signal }) => goalsApi.getAll(undefined, { signal }),
    enabled: open && (mode === 'edit' || mode === 'create'),
  });

  useEffect(() => {
    if (!open) return;
    const nextDraft = createDraft(task, initialTaskType);
    setDraft(nextDraft);
    setBaseline(nextDraft);
    setErrorMessage('');
    setDiscardOpen(false);
    setMode(task ? initialMode : 'create');
    setEditingSubtaskId('');
    setEditSubtaskDraft(null);
    setSubtaskToDelete(null);
    setNewSubtask({ title: '', description: '', dueDate: '', dueTime: '' });
  }, [open, task?._id, initialMode, initialTaskType]);

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };

  const isDirty = mode === 'edit' && JSON.stringify(draft) !== JSON.stringify(baseline);
  const isCreateDirty = mode === 'create' && JSON.stringify(draft) !== JSON.stringify(baseline);

  const requestClose = () => {
    if (isDirty || isCreateDirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  };

  const enterEdit = () => {
    const nextDraft = createDraft(task, initialTaskType);
    setDraft(nextDraft);
    setBaseline(nextDraft);
    setErrorMessage('');
    setMode('edit');
  };

  const cancelEdit = () => {
    if (isDirty) {
      setDiscardOpen(true);
    } else {
      setDraft(createDraft(task, initialTaskType));
      setErrorMessage('');
      setMode('view');
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setErrorMessage('Task name is required.');
      return;
    }
    if (isCreate && !draft.taskType) {
      setErrorMessage('Choose a task type before creating the task.');
      return;
    }

    try {
      const savedTask = await onSave(makePayload(draft, isCreate ? null : task));
      setErrorMessage('');
      if (isCreate) {
        onClose();
      } else {
        const nextDraft = createDraft(savedTask || { ...task, ...draft }, initialTaskType);
        setDraft(nextDraft);
        setBaseline(nextDraft);
        setMode('view');
      }
      onSaved?.(savedTask);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, `Could not ${isCreate ? 'add' : 'save'} this task.`));
      onError?.(error);
    }
  };

  const saveNewSubtask = async (event) => {
    event.preventDefault();
    if (!newSubtask.title.trim()) {
      setErrorMessage('Subtask name is required.');
      return;
    }
    try {
      await onAddSubtask?.(task._id, {
        title: newSubtask.title.trim(),
        ...(newSubtask.description.trim() ? { description: newSubtask.description.trim() } : {}),
        ...(newSubtask.dueDate ? { dueDate: newSubtask.dueDate } : {}),
        ...(newSubtask.dueTime ? { dueTime: newSubtask.dueTime } : {}),
      });
      setNewSubtask({ title: '', description: '', dueDate: '', dueTime: '' });
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not add this subtask.'));
      onError?.(error);
    }
  };

  const startEditingSubtask = (subtask) => {
    setEditingSubtaskId(subtask._id);
    setEditSubtaskDraft({
      title: subtask.title || '',
      description: subtask.description || '',
      dueDate: formatDateForInput(subtask.dueDate),
      dueTime: subtask.dueTime || '',
    });
    setErrorMessage('');
  };

  const saveSubtask = async (event, subtaskId) => {
    event.preventDefault();
    if (!editSubtaskDraft.title.trim()) {
      setErrorMessage('Subtask name is required.');
      return;
    }
    try {
      await onUpdateSubtask?.(task._id, subtaskId, {
        title: editSubtaskDraft.title.trim(),
        description: editSubtaskDraft.description.trim() || null,
        dueDate: editSubtaskDraft.dueDate || null,
        dueTime: editSubtaskDraft.dueTime || null,
      });
      setEditingSubtaskId('');
      setEditSubtaskDraft(null);
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not update this subtask.'));
      onError?.(error);
    }
  };

  const confirmDeleteSubtask = async () => {
    try {
      await onDeleteSubtask?.(task._id, subtaskToDelete._id);
      setSubtaskToDelete(null);
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not delete this subtask.'));
      onError?.(error);
    }
  };

  const toggleSubtaskCompletion = async (subtask, completed) => {
    try {
      await onUpdateSubtask?.(task._id, subtask._id, { completed });
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not update this subtask.'));
      onError?.(error);
    }
  };

  const goalOptions = Array.isArray(goals) ? goals : (goals.goals || []);
  const goalTitle = typeof task?.goalId === 'object'
    ? task.goalId?.title
    : goalOptions.find((goal) => String(goal._id) === String(task?.goalId))?.title;

  let footer = null;
  if (mode === 'edit' || mode === 'create') {
    footer = (
      <>
        <Button type="button" variant="secondary" onClick={mode === 'create' ? requestClose : cancelEdit}>
          Cancel
        </Button>
        <ProgressButton type="submit" form="task-detail-form" pending={isPending}>
          {mode === 'create' ? 'Create task' : 'Save changes'}
        </ProgressButton>
      </>
    );
  } else if (task?.taskType !== 'complex') {
    footer = (
      <Button
        type="button"
        variant={task?.status === 'done' ? 'secondary' : 'primary'}
        onClick={() => onToggleCompletion?.(task._id, task?.status !== 'done')}
        disabled={isCompleting}
      >
        {isCompleting ? 'Updating...' : task?.status === 'done' ? 'Reopen task' : 'Mark as done'}
      </Button>
    );
  }

  const headerActions = mode === 'view' && task ? (
    <Button type="button" variant="secondary" size="sm" onClick={enterEdit}>
      Edit
    </Button>
  ) : null;

  return (
    <>
      <DetailPanel
        open={open}
        title={mode === 'create' ? 'New task' : mode === 'edit' ? 'Edit task' : 'Task details'}
        onClose={requestClose}
        initialFocusRef={mode === 'edit' || mode === 'create' ? titleInputRef : undefined}
        presentation="modal"
        headerActions={headerActions}
        panelClassName="sm:max-w-[600px]"
        footer={footer}
      >
        {taskLoading ? (
          <div className="space-y-4" role="status" aria-label="Loading task">
            <div className="h-8 w-3/4 animate-pulse rounded bg-[var(--color-hover)]" />
            <div className="h-20 w-full animate-pulse rounded bg-[var(--color-hover)]" />
            <div className="h-36 w-full animate-pulse rounded bg-[var(--color-hover)]" />
          </div>
        ) : taskError ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(taskError, 'Task not found')}
            </p>
            {onRetry && (
              <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
                Retry
              </Button>
            )}
          </div>
        ) : mode === 'view' && task ? (
          <div className="space-y-6">
            {errorMessage && (
              <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-2 text-sm text-[var(--color-danger)]">
                {errorMessage}
              </p>
            )}
            <header className="flex items-start gap-3">
              <h1 className={`min-w-0 flex-1 break-words text-2xl font-semibold ${task.status === 'done' ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>
                {task.title}
              </h1>
              <span className="shrink-0 rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-xs text-[var(--color-muted)]">
                {task.taskType === 'complex' ? 'Complex task' : 'Normal task'}
              </span>
            </header>

            <TaskTimeLeft task={task} active={open && mode === 'view'} />

 <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Description </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text)]">
                {task.notes?.trim() || 'Not set'}
              </p>
            </section>
            <section aria-label="Task details">
              <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                <div className="flex min-h-11 items-center gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="status" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Status</span>
                  <span className={`rounded-full px-2 py-1 text-xs ${
                    task.status === 'done'
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-muted)]'
                      : 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                  }`}>
                    {formatStatus(task.status)}
                  </span>
                </div>
                <div className="flex min-h-11 items-center gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="priority" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Priority</span>
                  <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-1 text-xs text-[var(--color-text)]">
                    {formatPriority(task.priority)}
                  </span>
                </div>
                <div className="flex min-h-11 items-center gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="date" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Due date</span>
                  <span className="text-sm text-[var(--color-text)]">
                    {task.dueDate ? formatDate(task.dueDate) : 'Not set'}
                  </span>
                </div>
                <div className="flex min-h-11 items-center gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="time" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Due time</span>
                  <span className="text-sm text-[var(--color-text)]">
                    {task.dueTime ? formatDueTime(task.dueTime) : 'Not set'}
                  </span>
                </div>
                <div className="flex min-h-11 items-start gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="goal" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Goal</span>
                  <span className="text-sm text-[var(--color-text)]">{goalTitle || 'Not set'}</span>
                </div>
                <div className="flex min-h-11 items-start gap-2 border-b border-[var(--color-line)] py-2">
                  <DetailIcon type="tags" />
                  <span className="w-16 shrink-0 text-xs text-[var(--color-muted)]">Tags</span>
                  {task.tags?.length ? (
                    <span className="flex flex-wrap gap-1.5">
                      {task.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-[var(--color-surface-2)] px-2 py-1 text-xs text-[var(--color-text)]">{tag}</span>
                      ))}
                    </span>
                  ) : <span className="text-sm text-[var(--color-muted)]">Not set</span>}
                </div>
              </div>
              {task.recurring?.enabled && (
                <p className="mt-3 text-xs text-[var(--color-muted)]">
                  Repeats {task.recurring.frequency || 'daily'}
                  {task.recurring.until ? ` until ${formatDate(task.recurring.until)}` : ''}
                </p>
              )}
            </section>

           

            {task.taskType === 'complex' && (
              <section aria-label="Complex task subtasks" className="space-y-3">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Progress</h2>
                    <span className="text-xs text-[var(--color-muted)]">
                      {task.progress?.completed || 0} / {task.progress?.total || 0} subtasks · {task.progress?.percentage || 0}%
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)]"
                    role="progressbar"
                    aria-label="Complex task progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={task.progress?.percentage || 0}
                  >
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)] transition-[width] motion-reduce:transition-none"
                      style={{ width: `${task.progress?.percentage || 0}%` }}
                    />
                  </div>
                </div>

                <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Subtasks</h2>
                {task.subtasks?.length ? (
                  <div className="divide-y divide-[var(--color-line)] rounded-[var(--radius-control)] border border-[var(--color-line)] px-3">
                    {task.subtasks.map((subtask) => (
                      <div key={subtask._id} className="py-2">
                        {editingSubtaskId === subtask._id ? (
                          <form onSubmit={(event) => saveSubtask(event, subtask._id)} className="space-y-2">
                            <input
                              aria-label={`Subtask name: ${subtask.title}`}
                              value={editSubtaskDraft?.title || ''}
                              onChange={(event) => setEditSubtaskDraft((current) => ({ ...current, title: event.target.value }))}
                              className={inputClassName}
                            />
                            <input
                              aria-label={`Subtask description: ${subtask.title}`}
                              value={editSubtaskDraft?.description || ''}
                              onChange={(event) => setEditSubtaskDraft((current) => ({ ...current, description: event.target.value }))}
                              placeholder="Description (optional)"
                              className={inputClassName}
                            />
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input aria-label={`Subtask due date: ${subtask.title}`} type="date" value={editSubtaskDraft?.dueDate || ''} onChange={(event) => setEditSubtaskDraft((current) => ({ ...current, dueDate: event.target.value }))} className={inputClassName} />
                              <input aria-label={`Subtask due time: ${subtask.title}`} type="time" value={editSubtaskDraft?.dueTime || ''} onChange={(event) => setEditSubtaskDraft((current) => ({ ...current, dueTime: event.target.value }))} className={inputClassName} />
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button type="button" variant="ghost" size="sm" onClick={() => { setEditingSubtaskId(''); setEditSubtaskDraft(null); }}>Cancel</Button>
                              <Button type="submit" size="sm" disabled={isSubtaskPending}>Save subtask</Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(subtask.completed)}
                              disabled={isSubtaskPending}
                              aria-label={`${subtask.completed ? 'Reopen' : 'Complete'} subtask ${subtask.title}`}
                              onChange={(event) => toggleSubtaskCompletion(subtask, event.target.checked)}
                              className="h-4 w-4 accent-[var(--color-accent)]"
                            />
                            <span className={`min-w-0 flex-1 text-sm ${subtask.completed ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>
                              {subtask.title}
                              {subtask.description && <span className="mt-0.5 block whitespace-pre-wrap text-xs text-[var(--color-muted)]">{subtask.description}</span>}
                            </span>
                            <span className="text-xs text-[var(--color-muted)]">
                              {subtask.dueDate ? formatDate(subtask.dueDate) : ''}
                              {subtask.dueTime ? ` · ${formatDueTime(subtask.dueTime)}` : ''}
                            </span>
                            <TaskTimeLeft task={{ ...subtask, status: subtask.completed ? 'done' : 'todo' }} compact />
                            <button type="button" onClick={() => startEditingSubtask(subtask)} className="rounded px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)]">Edit</button>
                            <button type="button" onClick={() => setSubtaskToDelete(subtask)} className="rounded px-2 py-1 text-xs text-[var(--color-danger)] hover:bg-[var(--color-hover)]">Delete</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-3 py-4 text-sm text-[var(--color-muted)]">
                    No subtasks yet. Add one below to start tracking progress.
                  </p>
                )}
                <form onSubmit={saveNewSubtask} className="space-y-2 rounded-[var(--radius-control)] bg-[var(--color-surface-2)]/50 p-3">
                  <label className="block text-xs font-medium text-[var(--color-muted)]" htmlFor="new-subtask-title">Add a subtask</label>
                  <input id="new-subtask-title" value={newSubtask.title} onChange={(event) => setNewSubtask((current) => ({ ...current, title: event.target.value }))} placeholder="Subtask name" className={inputClassName} />
                  <input aria-label="New subtask description" value={newSubtask.description} onChange={(event) => setNewSubtask((current) => ({ ...current, description: event.target.value }))} placeholder="Description (optional)" className={inputClassName} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input aria-label="New subtask due date" type="date" value={newSubtask.dueDate} onChange={(event) => setNewSubtask((current) => ({ ...current, dueDate: event.target.value }))} className={inputClassName} />
                    <input aria-label="New subtask due time" type="time" value={newSubtask.dueTime} onChange={(event) => setNewSubtask((current) => ({ ...current, dueTime: event.target.value }))} className={inputClassName} />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={isSubtaskPending || !newSubtask.title.trim()}>
                      {isSubtaskPending ? 'Saving...' : 'Add subtask'}
                    </Button>
                  </div>
                </form>
              </section>
            )}

            <section className="text-xs text-[var(--color-muted)]">
              <p>Created {formatDate(task.createdAt, true)}</p>
              <p className="mt-1">Updated {formatDate(task.updatedAt, true)}</p>
            </section>
          </div>
        ) : (
          <form id="task-detail-form" onSubmit={handleSave} className="space-y-6">
            {isCreate && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-[var(--color-text)]">Choose a task type</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ['normal', 'Normal Task', 'Simple task with completion you control.'],
                    ['complex', 'Complex Task', 'Break it into subtasks with automatic progress.'],
                  ].map(([value, label, description]) => (
                    <label
                      key={value}
                      className={`flex cursor-pointer gap-3 rounded-[var(--radius-control)] border p-3 ${
                        draft.taskType === value ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/5' : 'border-[var(--color-line)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="taskType"
                        value={value}
                        checked={draft.taskType === value}
                        onChange={() => updateDraft('taskType', value)}
                        className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span>
                        <span className="block text-sm font-medium text-[var(--color-text)]">{label}</span>
                        <span className="mt-1 block text-xs text-[var(--color-muted)]">{description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {(!isCreate || draft.taskType) && (
              <>
            <input
              ref={titleInputRef}
              autoFocus
              aria-label="Task name"
              value={draft.title}
              onChange={(event) => updateDraft('title', event.target.value)}
              placeholder="Untitled"
              className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] hover:border-[var(--color-line)] focus:border-[var(--color-line)] focus-visible:ring-0"
            />

            <section aria-labelledby="task-properties-title">
              <h2 id="task-properties-title" className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Properties</h2>
              <PropertyList>
                {mode === 'edit' && task.taskType !== 'complex' && task.status !== 'done' && (
                  <PropertyRow label="Status">
                    <select aria-label="Task status" value={draft.status} onChange={(event) => updateDraft('status', event.target.value)} className={inputClassName}>
                      <option value="todo">To-do</option>
                      <option value="in_progress">In progress</option>
                    </select>
                  </PropertyRow>
                )}
                <PropertyRow label="Priority">
                  <select aria-label="Task priority" value={draft.priority} onChange={(event) => updateDraft('priority', event.target.value)} className={inputClassName}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </PropertyRow>
                <PropertyRow label="Due date">
                  <input aria-label="Task due date" type="date" value={draft.dueDate} onChange={(event) => updateDraft('dueDate', event.target.value)} className={inputClassName} />
                </PropertyRow>
                <PropertyRow label="Due time">
                  <input aria-label="Task due time" type="time" value={draft.dueTime} onChange={(event) => updateDraft('dueTime', event.target.value)} className={inputClassName} />
                </PropertyRow>
                <PropertyRow label="Tags">
                  <input aria-label="Task tags" value={draft.tagsText} onChange={(event) => updateDraft('tagsText', event.target.value)} placeholder="Separate tags with commas" className={inputClassName} />
                </PropertyRow>
                <PropertyRow label="Linked goal">
                  <select aria-label="Linked goal" value={draft.goalId} onChange={(event) => updateDraft('goalId', event.target.value)} className={inputClassName}>
                    <option value="">Not set</option>
                    {goalOptions.map((goal) => <option key={goal._id} value={goal._id}>{goal.title}</option>)}
                  </select>
                </PropertyRow>
              </PropertyList>
            </section>

            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Description</h2>
              <textarea
                aria-label="Task description"
                value={draft.notes}
                onChange={(event) => updateDraft('notes', event.target.value)}
                placeholder="Add description..."
                rows={3}
                className={`${inputClassName} resize-y`}
              />
            </section>

            {isCreate && draft.taskType === 'complex' && (
              <section>
                <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Subtasks</h2>
                <p className="mb-2 text-xs text-[var(--color-muted)]">Each starts incomplete. Add timing now or later.</p>
                {draft.subtasks.map((subtask, index) => (
                  <div key={`${index}-${subtask.title}`} className="mb-2 grid gap-2 rounded-[var(--radius-control)] border border-[var(--color-line)] p-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="min-w-0">
                      <p className="break-words text-sm text-[var(--color-text)]">{subtask.title}</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <input
                          aria-label={`Due date for ${subtask.title}`}
                          type="date"
                          value={subtask.dueDate}
                          onChange={(event) => updateDraft('subtasks', draft.subtasks.map((item, itemIndex) => itemIndex === index ? { ...item, dueDate: event.target.value } : item))}
                          className={inputClassName}
                        />
                        <input
                          aria-label={`Due time for ${subtask.title}`}
                          type="time"
                          value={subtask.dueTime}
                          onChange={(event) => updateDraft('subtasks', draft.subtasks.map((item, itemIndex) => itemIndex === index ? { ...item, dueTime: event.target.value } : item))}
                          className={inputClassName}
                        />
                      </div>
                    </div>
                    <button type="button" aria-label={`Remove subtask ${subtask.title}`} onClick={() => updateDraft('subtasks', draft.subtasks.filter((_, itemIndex) => itemIndex !== index))} className="self-start rounded px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)]">
                      Remove
                    </button>
                  </div>
                ))}
                <InlineAddRow noun="subtask" onSubmit={(title) => updateDraft('subtasks', [...draft.subtasks, { title, description: '', dueDate: '', dueTime: '', completed: false }])} />
              </section>
            )}

            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Repeat</h2>
              <label className="flex items-center gap-2 py-2 text-sm text-[var(--color-text)]">
                <input type="checkbox" checked={draft.recurringEnabled} onChange={(event) => updateDraft('recurringEnabled', event.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
                Repeat this task
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs text-[var(--color-muted)]">
                  Frequency
                  <select aria-label="Repeat frequency" value={draft.recurringFrequency} onChange={(event) => updateDraft('recurringFrequency', event.target.value)} className={inputClassName}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[var(--color-muted)]">
                  Repeat until
                  <input aria-label="Repeat until" type="date" value={draft.recurringUntil} onChange={(event) => updateDraft('recurringUntil', event.target.value)} className={inputClassName} />
                </label>
              </div>
            </section>
              </>
            )}

            {errorMessage && (
              <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-2 text-sm text-[var(--color-danger)]">
                {errorMessage}
              </p>
            )}
          </form>
        )}
      </DetailPanel>

      <ConfirmModal
        isOpen={discardOpen}
        title="Discard changes?"
        message="Your unsaved task changes will be lost."
        confirmText="Discard"
        onConfirm={() => {
          setDiscardOpen(false);
          if (mode === 'create') {
            onClose();
          } else {
            setDraft(createDraft(task));
            setErrorMessage('');
            setMode('view');
          }
        }}
        onCancel={() => setDiscardOpen(false)}
      />
      <ConfirmModal
        isOpen={Boolean(subtaskToDelete)}
        title="Delete subtask?"
        message={`Delete "${subtaskToDelete?.title}"? Parent progress will be recalculated.`}
        confirmText="Delete"
        loadingText="Deleting..."
        onConfirm={confirmDeleteSubtask}
        onCancel={() => setSubtaskToDelete(null)}
        loading={isSubtaskPending}
      />
    </>
  );
}
