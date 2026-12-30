import { lazy, Suspense, useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dayPlanningApi, tasksApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import { BlockDescriptionPreview } from './BlockDescriptionPreview';
import { getBlockDescriptionSummary } from './blockDescriptionUtils';

const LazyBlockDescriptionEditor = lazy(() => import('./BlockDescriptionEditor').then((module) => ({
  default: module.BlockDescriptionEditor,
})));

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]';
const inputClassName = `min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-text)] sm:text-sm ${FOCUS}`;
const cardClassName = 'rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)]';
const quietButton = `min-h-11 min-w-11 rounded-[var(--radius-control)] px-3 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] disabled:opacity-40 ${FOCUS}`;
const TEMP_KEY = 'day-planning:temporary-templates';
const DEFAULT_BLOCKS = [
  { title: 'Focus time', startTime: '08:00', endTime: '10:00' },
  { title: 'Get things done', startTime: '10:30', endTime: '12:00' },
  { title: 'Personal time', startTime: '14:00', endTime: '16:00' },
];

/* ---------- Helpers ---------- */

let sequence = 0;
const newKey = () => `${Date.now().toString(36)}-${sequence++}`;
const pad = (value) => String(value).padStart(2, '0');
const toDateKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromDateKey = (key, offset = 0) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day + offset);
};
const formatDate = (key) => new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(fromDateKey(key));
const formatTime = (value) => {
  const [hours, minutes] = value.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, hours, minutes));
};
const addHour = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  const total = Math.min(hours * 60 + minutes + 60, 1439);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
const isEmptyDoc = (doc) => !doc?.content?.some((node) => node.type !== 'paragraph' || node.content?.length);

const draftFrom = (template, fallbackName = '') => ({
  name: template?.name || fallbackName,
  blocks: (template?.blocks || DEFAULT_BLOCKS).map(({ title, startTime, endTime, description }) => ({
    key: newKey(), title, startTime, endTime, description,
  })),
});

const blockError = (blocks, block) => {
  if (!block.startTime || !block.endTime) return '';
  if (block.endTime <= block.startTime) return 'End time must be after start time.';
  const clash = blocks.find((other) => other !== block
    && block.startTime < other.endTime && other.startTime < block.endTime);
  return clash ? `Overlaps with ${clash.title || 'another block'}.` : '';
};

const removeStored = (key) => {
  try { window.localStorage.removeItem(key); } catch { /* storage is blocked */ }
};
const readTempIds = () => {
  try { return JSON.parse(window.localStorage.getItem(TEMP_KEY)) || []; } catch { return []; }
};
const writeTempIds = (ids) => {
  try { window.localStorage.setItem(TEMP_KEY, JSON.stringify(ids)); } catch { /* storage is blocked */ }
};

async function removeTemporaryTemplate(id) {
  await dayPlanningApi.deleteTemplate(id);
  writeTempIds(readTempIds().filter((item) => item !== id));
}

// The API can only build a plan from a template, so a one-day plan borrows one and removes it.
async function createOneDayPlan({ data, dateKey, timeZone }) {
  const template = await dayPlanningApi.createTemplate(data);
  writeTempIds([...readTempIds(), template._id]);
  try {
    await dayPlanningApi.createPlan({ dateKey, timeZone, templateId: template._id });
  } finally {
    await removeTemporaryTemplate(template._id).catch(() => {}); // retried on the next visit
  }
}

function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function NotesButton({ description, onClick }) {
  const { firstLine, total } = getBlockDescriptionSummary(description);
  return (
    <button type="button" onClick={onClick} className={`flex min-h-11 w-full min-w-0 items-center rounded-[var(--radius-control)] bg-[var(--color-hover)] px-3 text-left text-sm text-[var(--color-muted)] ${FOCUS}`}>
      {firstLine || total ? (
        <span className="block w-full min-w-0 [&>*]:mt-0">
          <span className="sr-only">Edit notes: </span>
          <BlockDescriptionPreview description={description} />
        </span>
      ) : (description ? 'Edit notes' : '+ Add notes or checklist')}
    </button>
  );
}

export default function ManageYourDayPage() {
  const queryClient = useQueryClient();
  const [dateKey, setDateKey] = useState(() => toDateKey());
  const [form, setForm] = useState(null); // { mode: 'template' | 'day', id, name, blocks, initial }
  const [openPicker, setOpenPicker] = useState(null);
  const [taskSearch, setTaskSearch] = useState('');
  const [templateToDelete, setTemplateToDelete] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [activeDescription, setActiveDescription] = useState(null);
  const search = useDebounced(taskSearch.trim());

  const templatesQuery = useQuery({
    queryKey: ['day-planning', 'templates'],
    queryFn: ({ signal }) => dayPlanningApi.getTemplates({ signal }),
  });
  const planQuery = useQuery({
    queryKey: ['day-planning', 'plan', dateKey],
    queryFn: ({ signal }) => dayPlanningApi.getPlan(dateKey, { signal }),
  });
  const tasksQuery = useQuery({
    queryKey: ['day-planning', 'schedulable-tasks', search],
    queryFn: ({ signal }) => tasksApi.getSchedulable(search, { signal }),
    enabled: Boolean(planQuery.data),
    placeholderData: keepPreviousData,
  });

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['day-planning'] }),
    queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  ]);
  const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const applyMutation = useMutation({
    mutationFn: (templateId) => dayPlanningApi.createPlan({ dateKey, timeZone: timeZone(), templateId }),
    onSuccess: refresh,
  });
  const assignMutation = useMutation({
    mutationFn: ({ blockIndex, taskId }) => dayPlanningApi.assignTask(dateKey, blockIndex, taskId),
    onSuccess: refresh,
  });
  const completeMutation = useMutation({ mutationFn: tasksApi.complete, onSuccess: refresh });
  const saveMutation = useMutation({
    mutationFn: ({ mode, id, data }) => {
      if (mode === 'day') return createOneDayPlan({ data, dateKey, timeZone: timeZone() });
      return id ? dayPlanningApi.updateTemplate(id, data) : dayPlanningApi.createTemplate(data);
    },
    onSuccess: async () => {
      await refresh();
      setForm(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: dayPlanningApi.deleteTemplate,
    onSuccess: async () => {
      setTemplateToDelete(null);
      await refresh();
    },
  });

  // Finish removing any temporary template left behind by a lost connection.
  useEffect(() => {
    readTempIds().forEach((id) => void removeTemporaryTemplate(id).catch(() => {}));
  }, []);

  const dirty = Boolean(form) && JSON.stringify({ name: form.name, blocks: form.blocks }) !== form.initial;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const tempIds = readTempIds();
  const templates = (templatesQuery.data || []).filter((template) => !tempIds.includes(template._id));
  const plan = planQuery.data;
  const openTasks = tasksQuery.data || [];
  const actionError = applyMutation.error || assignMutation.error || completeMutation.error;

  const changeDate = (next) => {
    setDateKey(next || toDateKey());
    setOpenPicker(null);
    applyMutation.reset();
    assignMutation.reset();
    completeMutation.reset();
  };
  const openForm = (mode, template) => {
    saveMutation.reset();
    const draft = draftFrom(template, mode === 'day' ? `${formatDate(dateKey)} plan` : '');
    setForm({ mode, id: template?._id, ...draft, initial: JSON.stringify(draft) });
    window.scrollTo(0, 0);
  };
  const closeForm = () => (dirty ? setConfirmDiscard(true) : setForm(null));
  const updateBlock = (key, changes) => setForm((current) => current && ({
    ...current,
    blocks: current.blocks.map((block) => (block.key === key ? { ...block, ...changes } : block)),
  }));
  const errors = form ? form.blocks.map((block) => blockError(form.blocks, block)) : [];
  const submit = (event) => {
    event.preventDefault();
    if (errors.some(Boolean)) return;
    saveMutation.mutate({
      mode: form.mode,
      id: form.id,
      data: {
        name: form.name.trim(),
        blocks: form.blocks.map(({ title, startTime, endTime, description }) => ({
          title, startTime, endTime, ...(description ? { description } : {}),
        })),
      },
    });
  };

  /* ---------- Description editor (shared by both views) ---------- */

  // Form notes live in the form until Save, so their temporary drafts are cleared on open and close.
  const openFormNotes = (key) => {
    removeStored(`day-form:block:${key}`);
    setActiveDescription({ type: 'form', key });
  };
  const closeNotes = () => {
    if (activeDescription.type === 'form') removeStored(`day-form:block:${activeDescription.key}`);
    setActiveDescription(null);
  };
  const isPlanNotes = activeDescription?.type === 'plan';
  const notesBlock = isPlanNotes
    ? plan?.blocks[activeDescription.index]
    : form?.blocks.find((block) => block.key === activeDescription?.key);
  const notesEditor = activeDescription && notesBlock && (
    <Suspense fallback={<div role="status" className="fixed inset-0 z-[140] grid place-items-center bg-black/60 text-sm text-white">Loading editor…</div>}>
      <LazyBlockDescriptionEditor
        title={notesBlock.title || 'Block notes'}
        initialDescription={notesBlock.description}
        storageKey={isPlanNotes
          ? `day-plan:${dateKey}:block:${activeDescription.index}`
          : `day-form:block:${activeDescription.key}`}
        onAutosave={isPlanNotes
          ? async (description) => {
            const updated = await dayPlanningApi.updatePlanBlockDescription(dateKey, activeDescription.index, description);
            queryClient.setQueryData(['day-planning', 'plan', dateKey], updated);
          }
          : undefined}
        onContentChange={isPlanNotes
          ? undefined
          : (description) => updateBlock(activeDescription.key, { description: isEmptyDoc(description) ? undefined : description })}
        onClose={closeNotes}
      />
    </Suspense>
  );

  if (templatesQuery.isPending) {
    return <QueryLoading label="Loading your day plan" onRetry={() => void templatesQuery.refetch()} />;
  }
  if (templatesQuery.error) {
    return (
      <div role="alert" className="py-8 text-center text-sm text-[var(--color-danger)]">
        {getApiErrorMessage(templatesQuery.error, 'Could not load your templates.')}
        <button type="button" className={`${quietButton} underline`} onClick={() => templatesQuery.refetch()}>Retry</button>
      </div>
    );
  }

  /* ---------- Create / edit view ---------- */

  if (form) {
    const isDay = form.mode === 'day';
    const saveLabel = isDay ? 'Save for this day' : form.id ? 'Save changes' : 'Save template';
    return (
      <>
        <form onSubmit={submit} className="mx-auto w-full max-w-2xl space-y-4 pb-6">
          <header className="flex items-start gap-1">
            <button type="button" aria-label="Back" className={`${quietButton} text-xl`} onClick={closeForm}>←</button>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-[var(--color-text)]">
                {isDay ? `Plan ${formatDate(dateKey)}` : form.id ? 'Edit template' : 'New template'}
              </h1>
              <p className="text-sm text-[var(--color-muted)]">
                {isDay
                  ? 'Appears on this date only. A saved day plan cannot be changed yet, so check the times.'
                  : 'Reusable on any day. Notes are saved when you save the template.'}
              </p>
            </div>
          </header>

          <label className="block text-xs text-[var(--color-muted)]">
            {isDay ? 'Plan name' : 'Template name'}
            <input required pattern=".*\S.*" maxLength={60} className={`${inputClassName} mt-1`} placeholder="On day, Off day, Exam day" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          </label>

          <ol className="space-y-3">
            {form.blocks.map((block, index) => (
              <li key={block.key} className={`${cardClassName} space-y-2 p-3`}>
                <div className="flex items-center gap-1">
                  <input required maxLength={80} className={`${inputClassName} font-medium`} aria-label={`Block ${index + 1} name`} placeholder="Block name" value={block.title} onChange={(event) => updateBlock(block.key, { title: event.target.value })} />
                  <button type="button" aria-label={`Remove block ${index + 1}`} className={quietButton} disabled={form.blocks.length === 1} onClick={() => setForm((current) => ({ ...current, blocks: current.blocks.filter((item) => item.key !== block.key) }))}>✕</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[['startTime', 'Starts'], ['endTime', 'Ends']].map(([field, label]) => (
                    <label key={field} className="min-w-0 text-xs text-[var(--color-muted)]">
                      {label}
                      <input required type="time" aria-label={`Block ${index + 1} ${label.toLowerCase()}`} className={`${inputClassName} mt-1`} value={block[field]} onChange={(event) => updateBlock(block.key, { [field]: event.target.value })} />
                    </label>
                  ))}
                </div>
                {errors[index] && <p role="alert" className="text-xs text-[var(--color-danger)]">{errors[index]}</p>}
                <NotesButton description={block.description} onClick={() => openFormNotes(block.key)} />
              </li>
            ))}
          </ol>

          <button
            type="button"
            className={`${quietButton} w-full border border-dashed border-[var(--color-line)]`}
            disabled={form.blocks.length >= 24}
            onClick={() => setForm((current) => {
              const start = current.blocks.map((block) => block.endTime).sort().at(-1) || '09:00';
              return { ...current, blocks: [...current.blocks, { key: newKey(), title: '', startTime: start, endTime: addHour(start) }] };
            })}
          >+ Add time block</button>

          {saveMutation.error && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(saveMutation.error, 'Could not save.')}</p>}

          <div className={`${cardClassName} sticky bottom-0 flex justify-end gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`}>
            <Button type="button" variant="secondary" size="sm" disabled={saveMutation.isPending} onClick={closeForm}>Cancel</Button>
            <Button type="submit" size="sm" pending={saveMutation.isPending} pendingText="Saving…" disabled={saveMutation.isPending || errors.some(Boolean)}>{saveLabel}</Button>
          </div>
        </form>
        <ConfirmModal
          isOpen={confirmDiscard}
          title="Discard changes?"
          message="Your unsaved changes will be lost."
          confirmText="Discard"
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={() => { setConfirmDiscard(false); setForm(null); }}
        />
        {notesEditor}
      </>
    );
  }

  /* ---------- Day view ---------- */

  const assigned = plan?.blocks.filter((block) => block.taskId) || [];
  const done = assigned.filter((block) => block.taskId.status === 'done').length;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Manage Your Day</h1>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous day" className={`${quietButton} text-xl`} onClick={() => changeDate(toDateKey(fromDateKey(dateKey, -1)))}>‹</button>
          <input type="date" aria-label="Choose a day" className={`${inputClassName} flex-1`} value={dateKey} onChange={(event) => changeDate(event.target.value)} />
          <button type="button" aria-label="Next day" className={`${quietButton} text-xl`} onClick={() => changeDate(toDateKey(fromDateKey(dateKey, 1)))}>›</button>
          <button type="button" className={quietButton} disabled={dateKey === toDateKey()} onClick={() => changeDate(toDateKey())}>Today</button>
        </div>
      </header>

      {actionError && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(actionError, 'Could not update your day plan.')}
        </p>
      )}

      {planQuery.isPending ? (
        <p role="status" className={`${cardClassName} p-6 text-center text-sm text-[var(--color-muted)]`}>Loading {formatDate(dateKey)}…</p>
      ) : planQuery.error ? (
        <div role="alert" className={`${cardClassName} p-4 text-sm text-[var(--color-danger)]`}>
          {getApiErrorMessage(planQuery.error, 'Could not load this day.')}
          <button type="button" className={`${quietButton} underline`} onClick={() => planQuery.refetch()}>Retry</button>
        </div>
      ) : plan ? (
        <section aria-label="Day plan" className="space-y-3">
          <div className={`${cardClassName} p-4`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="min-w-0 truncate text-base font-semibold text-[var(--color-text)]">{plan.name || 'Your plan'}</h2>
              <p className="shrink-0 text-sm tabular-nums text-[var(--color-muted)]">{assigned.length ? `${done} of ${assigned.length} done` : 'No tasks yet'}</p>
            </div>
            <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--color-line)]">
              <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${assigned.length ? (done / assigned.length) * 100 : 0}%` }} />
            </div>
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              {assigned.length && done === assigned.length ? 'All assigned tasks are done.' : 'Finish every assigned task to earn 20 XP.'}
            </p>
          </div>

          <ol className="space-y-2">
            {plan.blocks.map((block, index) => {
              const task = block.taskId;
              const taskDone = task?.status === 'done';
              return (
                <li key={`${block.startTime}-${index}`} className={`${cardClassName} space-y-2 p-3 sm:p-4`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 break-words text-sm font-semibold text-[var(--color-text)]">{block.title}</h3>
                    <p className="shrink-0 text-xs tabular-nums text-[var(--color-muted)]">{formatTime(block.startTime)} – {formatTime(block.endTime)}</p>
                  </div>
                  <NotesButton description={block.description} onClick={() => setActiveDescription({ type: 'plan', index })} />

                  {task ? (
                    <div className="border-t border-[var(--color-line)] pt-2">
                      <p className={`break-words text-sm ${taskDone ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>{task.title}</p>
                      <p className="text-xs text-[var(--color-muted)]">{task.priority || 'Normal'} priority{taskDone ? ', completed' : ''}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {!taskDone && (task.taskType === 'complex' ? (
                          <Link className={`${quietButton} inline-flex items-center border border-[var(--color-line)] no-underline`} to={`/app/tasks/${task._id}`}>Open subtasks</Link>
                        ) : (
                          <Button type="button" size="sm" pending={completeMutation.isPending && completeMutation.variables === task._id} pendingText="Completing…" disabled={completeMutation.isPending} onClick={() => completeMutation.mutate(task._id)}>Complete task</Button>
                        ))}
                        <button type="button" className={quietButton} disabled={assignMutation.isPending} onClick={() => assignMutation.mutate({ blockIndex: index, taskId: null })}>Unassign</button>
                      </div>
                    </div>
                  ) : openPicker === index ? (
                    <div className="space-y-2 border-t border-[var(--color-line)] pt-2">
                      <div className="flex gap-1">
                        <input className={inputClassName} aria-label="Search open tasks" placeholder="Search open tasks" value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} />
                        <button type="button" className={quietButton} onClick={() => setOpenPicker(null)}>Cancel</button>
                      </div>
                      <p className="text-xs text-[var(--color-muted)]">
                        Adding a task changes its due date to {formatDate(dateKey)}, {formatTime(block.startTime)}. A task from another block moves here.
                      </p>
                      <ul className="max-h-56 overflow-y-auto overscroll-contain">
                        {openTasks.map((option) => (
                          <li key={option._id}>
                            <button
                              type="button"
                              className={`${quietButton} w-full break-words py-2 text-left`}
                              disabled={assignMutation.isPending}
                              onClick={() => { setOpenPicker(null); assignMutation.mutate({ blockIndex: index, taskId: option._id }); }}
                            >{option.title}</button>
                          </li>
                        ))}
                      </ul>
                      {tasksQuery.error ? (
                        <p role="alert" className="text-xs text-[var(--color-danger)]">{getApiErrorMessage(tasksQuery.error, 'Could not load open tasks.')}</p>
                      ) : !openTasks.length && (
                        <p className="text-xs text-[var(--color-muted)]">
                          {tasksQuery.isPending ? 'Loading tasks…' : <>No matching open tasks. <Link className="text-[var(--color-accent)] underline" to="/app/tasks">Create one in Tasks</Link></>}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button type="button" className={`${quietButton} !text-[var(--color-accent)]`} disabled={assignMutation.isPending} onClick={() => { setTaskSearch(''); setOpenPicker(index); }}>
                      {assignMutation.isPending && assignMutation.variables?.blockIndex === index ? 'Saving…' : '+ Add task'}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <section className={`${cardClassName} p-4 sm:p-5`}>
          <h2 className="text-base font-semibold text-[var(--color-text)]">Just this day</h2>
          <p className="mb-3 mt-1 text-sm text-[var(--color-muted)]">Nothing is planned for {formatDate(dateKey)}. Make a plan that appears on this date only, or use a template below.</p>
          <Button type="button" onClick={() => openForm('day')}>Plan this day</Button>
        </section>
      )}

      <section className={`${cardClassName} p-4 sm:p-5`}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--color-text)]">Reusable templates</h2>
            <p className="text-xs text-[var(--color-muted)]">Available on every date.</p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => openForm('template')}>New template</Button>
        </div>
        {!templates.length && <p className="mt-3 text-sm text-[var(--color-muted)]">No templates yet. Create one for days you repeat.</p>}
        <ul className="mt-2 divide-y divide-[var(--color-line)]">
          {templates.map((template) => {
            const starts = template.blocks.map((block) => block.startTime).sort();
            const ends = template.blocks.map((block) => block.endTime).sort();
            return (
              <li key={template._id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <h3 className="truncate text-sm font-medium text-[var(--color-text)]">{template.name}</h3>
                  <p className="text-xs text-[var(--color-muted)]">{template.blocks.length} {template.blocks.length === 1 ? 'block' : 'blocks'}, {formatTime(starts[0])} – {formatTime(ends.at(-1))}</p>
                </div>
                <div className="flex items-center gap-1">
                  {planQuery.isSuccess && !plan && (
                    <Button type="button" size="sm" pending={applyMutation.isPending && applyMutation.variables === template._id} pendingText="Applying…" disabled={applyMutation.isPending} onClick={() => applyMutation.mutate(template._id)}>Use for this day</Button>
                  )}
                  <button type="button" className={quietButton} onClick={() => openForm('template', template)}>Edit</button>
                  <button type="button" className={quietButton} onClick={() => { deleteMutation.reset(); setTemplateToDelete(template); }}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <ConfirmModal
        isOpen={Boolean(templateToDelete)}
        title="Delete day template?"
        message="This removes the reusable template. Day plans already created from it will keep their saved time blocks."
        confirmText="Delete template"
        loading={deleteMutation.isPending}
        error={deleteMutation.error ? getApiErrorMessage(deleteMutation.error, 'Could not delete the template.') : undefined}
        onCancel={() => setTemplateToDelete(null)}
        onConfirm={() => deleteMutation.mutate(templateToDelete._id)}
      />
      {notesEditor}
    </div>
  );
}