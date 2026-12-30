import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import {
  CompactEmptyState,
  InlineAddRow,
  NotionTable,
  PropertyCell,
  PropertyPopover,
  RowMenu,
  SplitNewButton,
  TableHeader,
} from '../../Components/Notion';
import { TaskDetailPanel } from './TaskDetailPanel';
import { TaskTimeLeft } from './TaskTimeLeft.jsx';

const filters = ['today', 'all', 'overdue', 'todo', 'in_progress', 'done'];
const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

function formatDateForInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatTaskDueDate(value) {
  const dateKey = formatDateForInput(value);
  if (!dateKey) return '';
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function CalendarIcon({ className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none">
      <rect x="2.25" y="3.5" width="11.5" height="10.25" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5 2.25v2.5m6-2.5v2.5M2.5 6.5h11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function PriorityIcon({ className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none">
      <path d="M4 13V3m.5.5h7l-2 2.5 2 2.5h-7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TagIcon({ className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none">
      <path d="M2.5 8.2V3.5h4.7l6.3 6.3-3.7 3.7-6.3-6.3Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="5.2" cy="5.8" r=".75" fill="currentColor" />
    </svg>
  );
}

function TaskNameIcon({ className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none">
      <path d="M4 2.5h5l3 3v8H4v-11Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9 2.75V6h3.25M6 8.5h4m-4 2h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function TaskPropertyEditor({
  label,
  value,
  mode,
  onSave,
  options = [],
  placeholder,
  icon,
  ariaLabel,
  onError,
}) {
  const generatedId = useId();
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fieldId = `task-property-${generatedId}`;

  const getDraft = () => {
    if (mode === 'date') return formatDateForInput(value);
    if (mode === 'tags') return Array.isArray(value) ? value.join(', ') : '';
    return value || '';
  };

  const openEditor = () => {
    setDraft(getDraft());
    setErrorMessage('');
    setIsOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    let nextValue = draft;
    if (mode === 'date') nextValue = draft || null;
    if (mode === 'tags') {
      nextValue = draft.split(',').map((tag) => tag.trim()).filter(Boolean);
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await onSave(nextValue);
      setIsOpen(false);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, `Could not update ${label.toLowerCase()}.`));
      onError?.(error);
    } finally {
      setIsSaving(false);
    }
  };

  let displayValue = value;
  if (mode === 'priority') {
    const option = priorityOptions.find((item) => item.value === value);
    displayValue = option ? (
      <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-xs text-[var(--color-muted)]">
        {option.label}
      </span>
    ) : null;
  } else if (mode === 'tags') {
    displayValue = Array.isArray(value) && value.length ? (
      <span className="flex max-w-full items-center gap-1">
        {value.slice(0, 3).map((tag) => (
          <span key={tag} className="max-w-24 truncate rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-xs text-[var(--color-muted)]">
            {tag}
          </span>
        ))}
        {value.length > 3 && <span className="text-xs text-[var(--color-faint)]">+{value.length - 3}</span>}
      </span>
    ) : null;
  } else if (mode === 'date') {
    displayValue = value ? new Date(value).toLocaleDateString() : null;
  }

  return (
    <>
      <PropertyCell
        buttonRef={anchorRef}
        label={label}
        ariaLabel={ariaLabel}
        value={displayValue}
        placeholder={placeholder}
        icon={icon}
        onClick={openEditor}
        expanded={isOpen}
      />
      <PropertyPopover
        open={isOpen}
        onClose={() => setIsOpen(false)}
        anchorRef={anchorRef}
        label={`Edit ${label.toLowerCase()}`}
        className="w-[min(18rem,calc(100vw-16px))]"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <label className="block text-xs font-medium text-[var(--color-muted)]" htmlFor={fieldId}>
            {label}
          </label>
          {mode === 'select' || mode === 'priority' ? (
            <select
              autoFocus
              id={fieldId}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          ) : (
            <input
              autoFocus
              id={fieldId}
              type={mode === 'date' ? 'date' : 'text'}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={mode === 'tags' ? 'Tags' : placeholder}
              className="w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-faint)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
            />
            
          )}
          {errorMessage && <p role="alert" className="text-xs text-[var(--color-danger)]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </PropertyPopover>
    </>
  );
}

export default function TasksPage() {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const { taskId } = useParams();
  const [filter, setFilter] = useState('today');
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [completionConfirmation, setCompletionConfirmation] = useState(null);
  const [isCreatePanelOpen, setIsCreatePanelOpen] = useState(false);
  const [createTaskType, setCreateTaskType] = useState('');
  const [detailInitialMode, setDetailInitialMode] = useState('view');
  const [expandedTaskIds, setExpandedTaskIds] = useState(() => new Set());
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    if (taskId) setIsCreatePanelOpen(false);
  }, [taskId]);

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage('');
      toastTimerRef.current = null;
    }, 4000);
  };

  const { data: tasks = [], isPending, error, refetch } = useQuery({
    queryKey: ['tasks', filter],
    queryFn: async ({ signal }) => {
      if (filter === 'today') return tasksApi.getToday({}, { signal });
      if (filter === 'overdue') return tasksApi.getOverdue({ signal });
      const result = await tasksApi.getAll({ status: filter === 'all' ? undefined : filter }, { signal });
      return result.tasks || [];
    },
  });

  const {
    data: selectedTask,
    isPending: taskLoading,
    error: taskError,
    refetch: refetchTask,
  } = useQuery({
    queryKey: ['tasks', 'detail', taskId],
    queryFn: ({ signal }) => tasksApi.getById(taskId, { signal }),
    enabled: Boolean(taskId) && !isCreatePanelOpen,
    retry: false,
  });

  const invalidateTasks = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['tasks'] }),
    queryClient.invalidateQueries({ queryKey: ['day-planning', 'plan'] }),
  ]);

  const createMutation = useMutation({
    mutationFn: (data) => tasksApi.create(data),
    onSuccess: () => {
      invalidateTasks();
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id) => tasksApi.complete(id),
    onSuccess: (result, id) => {
      if (result?.task?._id) {
        queryClient.setQueryData(['tasks', 'detail', id], result.task);
      }
      setCompletionConfirmation(null);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', filter] });
      const previousTasks = queryClient.getQueryData(['tasks', filter]);
      queryClient.setQueryData(['tasks', filter], (current = []) => (
        Array.isArray(current)
          ? current.map((task) => task._id === id ? { ...task, status: 'done' } : task)
          : current
      ));
      return { previousTasks };
    },
    onError: (_mutationError, _id, context) => {
      if (context?.previousTasks !== undefined) {
        queryClient.setQueryData(['tasks', filter], context.previousTasks);
      }
    },
    onSettled: () => invalidateTasks(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => tasksApi.update(id, data),
    onSuccess: (task, { id }) => {
      invalidateTasks();
      queryClient.setQueryData(['tasks', 'detail', id], task);
    },
  });

  const subtaskMutation = useMutation({
    mutationFn: ({ action, taskId: parentTaskId, subtaskId, data }) => {
      if (action === 'add') return tasksApi.addSubtask(parentTaskId, data);
      if (action === 'update') return tasksApi.updateSubtask(parentTaskId, subtaskId, data);
      return tasksApi.deleteSubtask(parentTaskId, subtaskId);
    },
    onSuccess: (task, { taskId: parentTaskId }) => {
      invalidateTasks();
      queryClient.setQueryData(['tasks', 'detail', parentTaskId], task);
      showToast('Subtask updated');
      setCompletionConfirmation(null);
    },
    onError: (mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not update subtask.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => tasksApi.delete(id),
    onSuccess: () => {
      invalidateTasks();
      setTaskToDelete(null);
      if (taskId) closeTaskPanel();
    },
  });

  const openCreatePanel = (taskType = '') => {
    if (taskId) navigate('/app/tasks', { replace: true });
    setCreateTaskType(taskType);
    setIsCreatePanelOpen(true);
  };

  const openTaskPanel = (task, initialMode = 'view') => {
    setIsCreatePanelOpen(false);
    setDetailInitialMode(initialMode);
    navigate(`/app/tasks/${task._id}`);
  };

  const closeTaskPanel = () => {
    setIsCreatePanelOpen(false);
    setCreateTaskType('');
    navigate('/app/tasks', { replace: true });
  };

  const toggleSubtasks = (taskId) => {
    setExpandedTaskIds((current) => {
      const next = new Set(current);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const saveTaskDetails = (data) => {
    if (isCreatePanelOpen) return createMutation.mutateAsync(data);
    if (!selectedTask?._id) return Promise.reject(new Error('Select a task before saving.'));
    return updateMutation.mutateAsync({ id: selectedTask._id, data }).then((task) => {
      showToast('Task updated');
      return task;
    });
  };

  const toggleTaskCompletion = (id, shouldComplete) => {
    if (!shouldComplete) return;
    const task = tasks.find((item) => item._id === id) || selectedTask;
    setCompletionConfirmation({
      type: 'task',
      title: task?.title || 'this task',
      onConfirm: () => completeMutation.mutate(id),
    });
  };

  const requestSubtaskCompletion = (subtask, onConfirm) => {
    setCompletionConfirmation({ type: 'subtask', title: subtask.title, onConfirm });
  };

  const addSubtask = (parentTaskId, data) => subtaskMutation.mutateAsync({
    action: 'add',
    taskId: parentTaskId,
    data,
  });

  const updateSubtask = (parentTaskId, subtaskId, data) => subtaskMutation.mutateAsync({
    action: 'update',
    taskId: parentTaskId,
    subtaskId,
    data,
  });

  const removeSubtask = (parentTaskId, subtaskId) => subtaskMutation.mutateAsync({
    action: 'delete',
    taskId: parentTaskId,
    subtaskId,
  });

  if (isPending) {
    return <QueryLoading label="Loading tasks" onRetry={() => refetch()} />;
  }

  const rows = tasks.flatMap((task) => {
    const isExpanded = expandedTaskIds.has(task._id);
    const row = (
      <motion.tr
        key={task._id}
        layout={!reducedMotion}
        initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.16 }}
        className="group h-[46px] border-b border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)] motion-reduce:transition-none"
      >
        <td className="w-10 px-3 py-1.5">
          {task.taskType === 'complex' ? (
            <span className="text-xs text-[var(--color-muted)]" aria-label={`${task.progress?.percentage || 0}% complete`}>
              {task.progress?.percentage || 0}%
            </span>
          ) : (
            <input
              type="checkbox"
              checked={task.status === 'done'}
              disabled={task.status === 'done' || completeMutation.isPending || updateMutation.isPending}
              aria-label={`${task.status === 'done' ? 'Completed' : 'Complete'} ${task.title}`}
              onChange={() => toggleTaskCompletion(task._id, true)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
          )}
        </td>
        <td className="min-w-[220px] px-3 py-1.5">
          <div className="flex items-center gap-2">
            {task.taskType === 'complex' ? (
              <button
                type="button"
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} subtasks for ${task.title}`}
                aria-expanded={isExpanded}
                onClick={() => toggleSubtasks(task._id)}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--color-faint)] transition-colors hover:bg-[var(--color-active)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] motion-reduce:transition-none"
              >
                <span aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${isExpanded ? 'rotate-90' : ''}`}>›</span>
              </button>
            ) : <span className="w-6 shrink-0" />}
            <button
              type="button"
              onClick={() => openTaskPanel(task)}
              className={`min-w-0 flex-1 truncate text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${
              task.status === 'done' ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'
            }`}>
              {task.title}
            </button>
            <button
              type="button"
              onClick={() => openTaskPanel(task, 'edit')}
              aria-label={`Edit task: ${task.title}`}
              className="rounded px-1.5 py-0.5 text-xs text-[var(--color-muted)] opacity-100 transition-colors hover:bg-[var(--color-active)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 motion-reduce:transition-none"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => openTaskPanel(task)}
              aria-label={`Open task: ${task.title}`}
              className="rounded px-1.5 py-0.5 text-xs text-[var(--color-muted)] opacity-100 transition-colors hover:bg-[var(--color-active)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 motion-reduce:transition-none"
            >
              Open
            </button>
          </div>
        </td>
        <td className="whitespace-nowrap px-1 py-1.5">
          <TaskPropertyEditor
            label="Priority"
            value={task.priority || 'medium'}
            mode="priority"
            options={priorityOptions}
            placeholder="Medium"
            ariaLabel={`Edit priority for ${task.title}`}
            onSave={(priority) => updateMutation.mutateAsync({ id: task._id, data: { priority } })}
            onError={(mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not update priority.'))}
          />
        </td>
        <td className="max-w-[240px] px-1 py-1.5">
          <TaskPropertyEditor
            label="Tags"
            value={task.tags || []}
            mode="tags"
            placeholder="Add tags"
            ariaLabel={`Edit tags for ${task.title}`}
            onSave={(tags) => updateMutation.mutateAsync({ id: task._id, data: { tags } })}
            onError={(mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not update tags.'))}
          />
        </td>
        <td className="whitespace-nowrap px-1 py-1.5">
          <div className="flex items-center gap-2">
            <TaskPropertyEditor
              label="Due date"
              value={task.dueDate}
              mode="date"
              placeholder="Set date"
              icon={CalendarIcon}
              ariaLabel={`Edit due date for ${task.title}`}
              onSave={(dueDate) => updateMutation.mutateAsync({ id: task._id, data: { dueDate } })}
              onError={(mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not update due date.'))}
            />
            <TaskTimeLeft task={task} compact />
          </div>
        </td>
        <td className="w-10 px-2 py-1.5 text-right">
          <RowMenu
            label={`Actions for ${task.title}`}
            items={[
              { label: 'Open details', onSelect: () => openTaskPanel(task) },
              { label: 'Edit task', onSelect: () => openTaskPanel(task, 'edit') },
              { label: 'Delete task', danger: true, onSelect: () => setTaskToDelete(task) },
            ]}
          />
        </td>
      </motion.tr>
    );

    if (task.taskType !== 'complex' || !isExpanded) return [row];

    return [
      row,
      <motion.tr
        key={`${task._id}-subtasks`}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.16 }}
        className="border-b border-[var(--color-line)] bg-[var(--color-surface)]/40"
      >
        <td colSpan={6} className="px-3 py-1">
          <div className="ml-10 border-l border-[var(--color-line)] pl-3">
            {(task.subtasks || []).map((subtask) => (
              <label key={subtask._id} className="flex min-h-[38px] items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(subtask.completed)}
                  disabled={subtask.completed || subtaskMutation.isPending}
                  aria-label={`${subtask.completed ? 'Completed' : 'Complete'} subtask ${subtask.title}`}
                  onChange={() => requestSubtaskCompletion(subtask, () => subtaskMutation.mutate({
                    action: 'update',
                    taskId: task._id,
                    subtaskId: subtask._id,
                    data: { completed: true },
                  }))}
                  className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                />
                <span className={subtask.completed ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}>
                  {subtask.title}
                  {subtaskMutation.isPending && subtaskMutation.variables?.subtaskId === subtask._id && (
                    <span className="ml-2 text-xs text-[var(--color-muted)]">Saving…</span>
                  )}
                </span>
              </label>
            ))}
            {task.status !== 'done' && <InlineAddRow
              noun="subtask"
              onSubmit={(title) => addSubtask(task._id, { title })}
              formatErrorMessage={(mutationError) => getApiErrorMessage(mutationError, 'Could not add subtask.')}
              onError={(mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not add subtask.'))}
              className="max-w-md"
            />}
          </div>
        </td>
      </motion.tr>,
    ];
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Tasks</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Manage your work and priorities</p>
        </div>
        <SplitNewButton
          label="New"
          onClick={() => openCreatePanel()}
          options={[
            { label: 'Normal Task', onSelect: () => openCreatePanel('normal') },
            { label: ' Complex Task', onSelect: () => openCreatePanel('complex') },
          ]}
        />
      </header>

      {(completeMutation.error || updateMutation.error || subtaskMutation.error || deleteMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(
            completeMutation.error || updateMutation.error || subtaskMutation.error || deleteMutation.error,
            'Could not update tasks.'
          )}
        </p>
      )}

      <div role="group" aria-label="Task filters" className="flex gap-1 overflow-x-auto border-b border-[var(--color-line)]">
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
            className={`whitespace-nowrap rounded-t-[var(--radius-control)] px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent)] motion-reduce:transition-none ${
              filter === item
                ? 'border-b-2 border-[var(--color-text)] text-[var(--color-text)]'
                : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]'
            }`}
          >
            {item.charAt(0).toUpperCase() + item.slice(1).replace('_', ' ')}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-2">
          <p className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not load tasks.')}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!error && tasks.length === 0 && (
        <CompactEmptyState message="No tasks in this view yet." />
      )}

      {!error && tasks.length > 0 && (
        <p className="text-xs text-[var(--color-faint)] sm:hidden">{tasks.length} tasks</p>
      )}

      <div className="space-y-2 sm:hidden">
        {tasks.map((task) => (
          <article
            key={task._id}
            className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-surface)] p-3"
          >
            <div className="flex min-w-0 items-start gap-2">
              {task.taskType === 'complex' ? (
                <span className="grid min-h-11 min-w-11 shrink-0 place-items-center text-xs text-[var(--color-muted)]">
                  {task.progress?.completed || 0}/{task.progress?.total || 0}
                </span>
              ) : <label className="grid min-h-11 min-w-11 shrink-0 place-items-center">
                <input
                  type="checkbox"
                  checked={task.status === 'done'}
                  disabled={task.status === 'done' || completeMutation.isPending || updateMutation.isPending}
                  aria-label={`${task.status === 'done' ? 'Completed' : 'Complete'} ${task.title}`}
                  onChange={() => toggleTaskCompletion(task._id, true)}
                  className="h-5 w-5 accent-[var(--color-accent)] disabled:cursor-not-allowed"
                />
              </label>}
              <button
                type="button"
                onClick={() => openTaskPanel(task)}
                className={`min-h-11 min-w-0 flex-1 break-words text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${
                  task.status === 'done' ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'
                }`}
              >
                {task.title}
              </button>
              <button
                type="button"
                onClick={() => openTaskPanel(task, 'edit')}
                aria-label={`Edit task: ${task.title}`}
                className="min-h-11 rounded px-2 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
              >
                Edit
              </button>
              <RowMenu
                label={`Actions for ${task.title}`}
                items={[
                  { label: 'Open details', onSelect: () => openTaskPanel(task) },
                  { label: 'Edit task', onSelect: () => openTaskPanel(task, 'edit') },
                  { label: 'Delete task', danger: true, onSelect: () => setTaskToDelete(task) },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-7 text-xs">
              <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-[var(--color-muted)]">
                {task.taskType === 'complex' ? `Complex · ${task.progress?.percentage || 0}%` : 'Normal'}
              </span>
              <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-[var(--color-muted)]">
                Priority · {task.priority || 'medium'}
              </span>
              <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-[var(--color-muted)]">
                Due · {task.dueDate ? formatTaskDueDate(task.dueDate) : 'Not set'}
              </span>
              <TaskTimeLeft task={task} compact />
            </div>
          </article>
        ))}
      </div>

      <NotionTable className="hidden sm:block" tableClassName="min-w-[760px]">
        <TableHeader
          columns={[
            { id: 'checkbox', label: '', className: 'w-10' },
            { id: 'task', label: 'Task', icon: TaskNameIcon },
            { id: 'priority', label: 'Priority', icon: PriorityIcon },
            { id: 'tags', label: 'Tags', icon: TagIcon },
            { id: 'due-date', label: 'Due date', icon: CalendarIcon },
            { id: 'actions', label: '', className: 'w-10' },
          ]}
        />
        <tbody>
          <AnimatePresence initial={false}>
            {rows}
          </AnimatePresence>
        </tbody>
      </NotionTable>

      <TaskDetailPanel
        open={isCreatePanelOpen || Boolean(taskId)}
        task={isCreatePanelOpen ? null : selectedTask}
        taskLoading={Boolean(taskId) && !isCreatePanelOpen && taskLoading}
        taskError={Boolean(taskId) && !isCreatePanelOpen ? taskError : null}
        onRetry={() => refetchTask()}
        onClose={closeTaskPanel}
        onSave={saveTaskDetails}
        initialTaskType={createTaskType}
        onSaved={(savedTask) => {
          if (savedTask?._id) queryClient.setQueryData(['tasks', 'detail', savedTask._id], savedTask);
        }}
        onToggleCompletion={toggleTaskCompletion}
        onRequestSubtaskCompletion={requestSubtaskCompletion}
        onAddSubtask={addSubtask}
        onUpdateSubtask={updateSubtask}
        onDeleteSubtask={removeSubtask}
        onError={(mutationError) => showToast(getApiErrorMessage(mutationError, 'Could not save task details.'))}
        isPending={isCreatePanelOpen ? createMutation.isPending : updateMutation.isPending}
        isCompleting={completeMutation.isPending || updateMutation.isPending}
        isSubtaskPending={subtaskMutation.isPending}
        initialMode={detailInitialMode}
      />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            role="alert"
            aria-live="assertive"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-[max(16px,env(safe-area-inset-right))] z-[120] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-popover)] px-4 py-3 text-sm text-[var(--color-text)] shadow-xl"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToastMessage('')}
              className="rounded px-1 text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
            >
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete task?"
        message={`Delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        loadingText="Deleting..."
        onConfirm={() => deleteMutation.mutate(taskToDelete._id)}
        onCancel={() => setTaskToDelete(null)}
        loading={deleteMutation.isPending}
      />
      <ConfirmModal
        isOpen={Boolean(completionConfirmation)}
        title={`Complete ${completionConfirmation?.type || 'task'}?`}
        message={`"${completionConfirmation?.title}" will be marked complete and cannot be reopened.`}
        confirmText="Complete"
        confirmVariant="primary"
        loading={completeMutation.isPending || subtaskMutation.isPending}
        loadingText="Completing…"
        error={completeMutation.error
          ? getApiErrorMessage(completeMutation.error, 'Could not complete this task.')
          : subtaskMutation.error
            ? getApiErrorMessage(subtaskMutation.error, 'Could not complete this subtask.')
            : undefined}
        onConfirm={() => {
          completionConfirmation?.onConfirm();
        }}
        onCancel={() => {
          if (!completeMutation.isPending && !subtaskMutation.isPending) {
            setCompletionConfirmation(null);
            completeMutation.reset();
            subtaskMutation.reset();
          }
        }}
      />
    </div>
  );
}
