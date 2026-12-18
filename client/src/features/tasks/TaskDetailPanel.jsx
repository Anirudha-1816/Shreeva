import { useEffect, useRef, useState } from 'react';
import { Button } from '../../Components/Button';
import {
  DetailPanel,
  InlineAddRow,
  PropertyList,
  PropertyRow,
} from '../../Components/Notion';
import { ProgressButton } from '../../motion/ProgressButton';
import { getApiErrorMessage } from '../../api/response';

const inputClassName = 'w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1.5 text-sm text-[var(--color-text)] outline-none transition-colors hover:border-[var(--color-line)] focus:border-[var(--color-line)] focus:bg-[var(--color-hover)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] motion-reduce:transition-none';

function formatDateForInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function createDraft(task) {
  return {
    title: task?.title || '',
    notes: task?.notes || '',
    dueDate: formatDateForInput(task?.dueDate),
    dueTime: task?.dueTime || '',
    priority: task?.priority || 'medium',
    status: task?.status || 'todo',
    tagsText: task?.tags?.join(', ') || '',
    subtasks: (task?.subtasks || []).map((subtask) => ({
      title: subtask.title,
      completed: Boolean(subtask.completed),
    })),
    recurringEnabled: Boolean(task?.recurring?.enabled),
    recurringFrequency: task?.recurring?.frequency || 'daily',
    recurringUntil: formatDateForInput(task?.recurring?.until),
    goalId: task?.goalId || '',
    projectId: task?.projectId || '',
  };
}

function cleanTags(tagsText) {
  return tagsText.split(',').map((tag) => tag.trim()).filter(Boolean);
}

function makePayload(draft, task) {
  const title = draft.title.trim();
  const tags = cleanTags(draft.tagsText);
  const subtasks = draft.subtasks.map(({ title: subtaskTitle, completed }) => ({
    title: subtaskTitle.trim(),
    completed: Boolean(completed),
  }));
  const recurring = {
    enabled: draft.recurringEnabled,
    frequency: draft.recurringFrequency,
    ...(draft.recurringUntil ? { until: draft.recurringUntil } : {}),
  };

  if (!task) {
    const payload = { title };
    if (draft.notes.trim()) payload.notes = draft.notes.trim();
    if (draft.dueDate) payload.dueDate = draft.dueDate;
    if (draft.dueTime) payload.dueTime = draft.dueTime;
    if (draft.priority !== 'medium') payload.priority = draft.priority;
    if (tags.length) payload.tags = tags;
    if (subtasks.length) payload.subtasks = subtasks;
    if (recurring.enabled || recurring.frequency !== 'daily' || recurring.until) {
      payload.recurring = recurring;
    }
    if (draft.goalId.trim()) payload.goalId = draft.goalId.trim();
    if (draft.projectId.trim()) payload.projectId = draft.projectId.trim();
    return payload;
  }

  return {
    title,
    notes: draft.notes.trim() || null,
    dueDate: draft.dueDate || null,
    dueTime: draft.dueTime || null,
    priority: draft.priority,
    ...(task.status === 'done' ? {} : { status: draft.status }),
    tags,
    subtasks,
    recurring,
    goalId: draft.goalId.trim() || null,
    projectId: draft.projectId.trim() || null,
  };
}

export function TaskDetailPanel({
  open,
  task,
  onClose,
  onSave,
  onError,
  isPending = false,
}) {
  const [draft, setDraft] = useState(() => createDraft(task));
  const [errorMessage, setErrorMessage] = useState('');
  const titleInputRef = useRef(null);
  const isCreate = !task;

  useEffect(() => {
    setDraft(createDraft(task));
    setErrorMessage('');
  }, [task]);

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setErrorMessage('Task name is required.');
      return;
    }

    try {
      await onSave(makePayload(draft, task));
      setErrorMessage('');
      onClose();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, `Could not ${isCreate ? 'add' : 'save'} this task.`));
      onError?.(error);
    }
  };

  return (
    <DetailPanel
      open={open}
      title={isCreate ? 'New task' : 'Task details'}
      onClose={onClose}
      initialFocusRef={titleInputRef}
      panelClassName="md:max-w-[560px]"
      footer={(
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <ProgressButton type="submit" form="task-detail-form" pending={isPending}>
            {isCreate ? 'Create task' : 'Save changes'}
          </ProgressButton>
        </>
      )}
    >
      <form id="task-detail-form" onSubmit={handleSave} className="space-y-6">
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
          <h3 id="task-properties-title" className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Properties
          </h3>
          <PropertyList>
            {!isCreate && (
              <PropertyRow label="Status">
                {task.status === 'done' ? (
                  <span className="px-2 text-[var(--color-muted)]">Completed</span>
                ) : (
                  <select
                    aria-label="Task status"
                    value={draft.status}
                    onChange={(event) => updateDraft('status', event.target.value)}
                    className={inputClassName}
                  >
                    <option value="todo">To-do</option>
                    <option value="in_progress">In progress</option>
                  </select>
                )}
              </PropertyRow>
            )}
            <PropertyRow label="Priority">
              <select
                aria-label="Task priority"
                value={draft.priority}
                onChange={(event) => updateDraft('priority', event.target.value)}
                className={inputClassName}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </PropertyRow>
            <PropertyRow label="Due date">
              <input
                aria-label="Task due date"
                type="date"
                value={draft.dueDate}
                onChange={(event) => updateDraft('dueDate', event.target.value)}
                className={inputClassName}
              />
            </PropertyRow>
            <PropertyRow label="Due time">
              <input
                aria-label="Task due time"
                type="time"
                value={draft.dueTime}
                onChange={(event) => updateDraft('dueTime', event.target.value)}
                className={inputClassName}
              />
            </PropertyRow>
            <PropertyRow label="Tags">
              <input
                aria-label="Task tags"
                value={draft.tagsText}
                onChange={(event) => updateDraft('tagsText', event.target.value)}
                placeholder="Separate tags with commas"
                className={inputClassName}
              />
            </PropertyRow>
            <PropertyRow label="Goal ID">
              <input
                aria-label="Goal ID"
                value={draft.goalId}
                onChange={(event) => updateDraft('goalId', event.target.value)}
                placeholder="Optional"
                className={inputClassName}
              />
            </PropertyRow>
            <PropertyRow label="Project ID">
              <input
                aria-label="Project ID"
                value={draft.projectId}
                onChange={(event) => updateDraft('projectId', event.target.value)}
                placeholder="Optional"
                className={inputClassName}
              />
            </PropertyRow>
          </PropertyList>
        </section>

        <section aria-labelledby="task-notes-title">
          <h3 id="task-notes-title" className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Notes
          </h3>
          <textarea
            aria-label="Task notes"
            value={draft.notes}
            onChange={(event) => updateDraft('notes', event.target.value)}
            onInput={(event) => {
              event.currentTarget.style.height = 'auto';
              event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`;
            }}
            placeholder="Add notes..."
            rows={3}
            className={`${inputClassName} resize-y`}
          />
        </section>

        <section aria-labelledby="task-subtasks-title">
          <h3 id="task-subtasks-title" className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Subtasks
          </h3>
          <div className="divide-y divide-[var(--color-line)]">
            {draft.subtasks.map((subtask, index) => (
              <div key={`${index}-${subtask.title}`} className="flex min-h-[42px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={subtask.completed}
                  aria-label={`Complete subtask ${subtask.title}`}
                  onChange={(event) => {
                    const subtasks = draft.subtasks.map((item, itemIndex) => (
                      itemIndex === index ? { ...item, completed: event.target.checked } : item
                    ));
                    updateDraft('subtasks', subtasks);
                  }}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                <span className={`min-w-0 flex-1 text-sm ${subtask.completed ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>
                  {subtask.title}
                </span>
                <button
                  type="button"
                  aria-label={`Remove subtask ${subtask.title}`}
                  onClick={() => updateDraft('subtasks', draft.subtasks.filter((_, itemIndex) => itemIndex !== index))}
                  className="rounded px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <InlineAddRow
            noun="subtask"
            onSubmit={async (title) => {
              updateDraft('subtasks', [...draft.subtasks, { title, completed: false }]);
            }}
          />
        </section>

        <section aria-labelledby="task-recurring-title">
          <h3 id="task-recurring-title" className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Repeat
          </h3>
          <label className="flex items-center gap-2 py-2 text-sm text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={draft.recurringEnabled}
              onChange={(event) => updateDraft('recurringEnabled', event.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            Repeat this task
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-[var(--color-muted)]">
              Frequency
              <select
                aria-label="Repeat frequency"
                value={draft.recurringFrequency}
                onChange={(event) => updateDraft('recurringFrequency', event.target.value)}
                className={inputClassName}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-[var(--color-muted)]">
              Repeat until
              <input
                aria-label="Repeat until"
                type="date"
                value={draft.recurringUntil}
                onChange={(event) => updateDraft('recurringUntil', event.target.value)}
                className={inputClassName}
              />
            </label>
          </div>
        </section>

        {errorMessage && (
          <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-2 text-sm text-[var(--color-danger)]">
            {errorMessage}
          </p>
        )}
      </form>
    </DetailPanel>
  );
}
