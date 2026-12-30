import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dayPlanningApi, tasksApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';

const inputClassName = 'w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]';
const defaultBlocks = [
  { title: 'Focus time', startTime: '08:00', endTime: '10:00' },
  { title: 'Get things done', startTime: '10:30', endTime: '12:00' },
  { title: 'Personal time', startTime: '14:00', endTime: '16:00' },
];

function localDateKey() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function templateDraft(template) {
  return {
    name: template?.name || '',
    blocks: template?.blocks?.map(({ title, startTime, endTime }) => ({
      title,
      startTime,
      endTime,
    })) || defaultBlocks.map((block) => ({ ...block })),
  };
}

function formatTime(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(2000, 0, 1, hours, minutes));
}

export default function ManageYourDayPage() {
  const queryClient = useQueryClient();
  const [dateKey, setDateKey] = useState(localDateKey);
  const [taskSearch, setTaskSearch] = useState('');
  const [templateDraftValue, setTemplateDraftValue] = useState(() => templateDraft());
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [isTemplateFormOpen, setIsTemplateFormOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState(null);
  const [openTaskPicker, setOpenTaskPicker] = useState(null);

  const templatesQuery = useQuery({
    queryKey: ['day-planning', 'templates'],
    queryFn: ({ signal }) => dayPlanningApi.getTemplates({ signal }),
  });
  const planQuery = useQuery({
    queryKey: ['day-planning', 'plan', dateKey],
    queryFn: ({ signal }) => dayPlanningApi.getPlan(dateKey, { signal }),
    enabled: Boolean(dateKey),
  });
  const tasksQuery = useQuery({
    queryKey: ['day-planning', 'schedulable-tasks', taskSearch],
    queryFn: ({ signal }) => tasksApi.getSchedulable(taskSearch, { signal }),
    enabled: Boolean(planQuery.data),
  });

  const invalidateDayPlanning = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['day-planning', 'plan'] }),
      queryClient.invalidateQueries({ queryKey: ['day-planning', 'templates'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
    ]);
  };

  const createPlanMutation = useMutation({
    mutationFn: (templateId) => dayPlanningApi.createPlan({
      dateKey,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      templateId,
    }),
    onSuccess: invalidateDayPlanning,
  });
  const assignTaskMutation = useMutation({
    mutationFn: ({ blockIndex, taskId }) => dayPlanningApi.assignTask(dateKey, blockIndex, taskId),
    onSuccess: invalidateDayPlanning,
  });
  const createTemplateMutation = useMutation({
    mutationFn: dayPlanningApi.createTemplate,
    onSuccess: async () => {
      await invalidateDayPlanning();
      setIsTemplateFormOpen(false);
      setEditingTemplate(null);
    },
  });
  const updateTemplateMutation = useMutation({
    mutationFn: ({ id, data }) => dayPlanningApi.updateTemplate(id, data),
    onSuccess: async () => {
      await invalidateDayPlanning();
      setIsTemplateFormOpen(false);
      setEditingTemplate(null);
    },
  });
  const deleteTemplateMutation = useMutation({
    mutationFn: dayPlanningApi.deleteTemplate,
    onSuccess: async () => {
      setTemplateToDelete(null);
      await invalidateDayPlanning();
    },
  });
  const completeTaskMutation = useMutation({
    mutationFn: tasksApi.complete,
    onSuccess: invalidateDayPlanning,
  });

  const templates = templatesQuery.data || [];
  const plan = planQuery.data;
  const openTasks = tasksQuery.data || [];
  const completedCount = plan?.progress?.completed ?? 0;
  const blockCount = plan?.progress?.total ?? 0;
  const progressPercent = plan?.progress?.percentage ?? 0;
  const templateMutationError = createTemplateMutation.error || updateTemplateMutation.error;
  const schedulingError = createPlanMutation.error || assignTaskMutation.error || completeTaskMutation.error;

  const startCreateTemplate = () => {
    setEditingTemplate(null);
    setTemplateDraftValue(templateDraft());
    setIsTemplateFormOpen(true);
  };
  const startEditTemplate = (template) => {
    setEditingTemplate(template);
    setTemplateDraftValue(templateDraft(template));
    setIsTemplateFormOpen(true);
  };
  const updateBlock = (index, field, value) => {
    setTemplateDraftValue((current) => ({
      ...current,
      blocks: current.blocks.map((block, blockIndex) => (
        blockIndex === index ? { ...block, [field]: value } : block
      )),
    }));
  };
  const saveTemplate = (event) => {
    event.preventDefault();
    const data = {
      name: templateDraftValue.name.trim(),
      blocks: templateDraftValue.blocks,
    };
    if (editingTemplate) {
      updateTemplateMutation.mutate({ id: editingTemplate._id, data });
    } else {
      createTemplateMutation.mutate(data);
    }
  };

  if (templatesQuery.isPending || planQuery.isPending) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" /></div>;
  }

  if (templatesQuery.error || planQuery.error) {
    const error = templatesQuery.error || planQuery.error;
    return (
      <div role="alert" className="py-8 text-center text-sm text-[var(--color-danger)]">
        {getApiErrorMessage(error, 'Could not load your day plan.')}
        <button type="button" className="ml-2 underline" onClick={() => {
          templatesQuery.refetch();
          planQuery.refetch();
        }}>Retry</button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">Make today count</p>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--color-text)]">Manage Your Day</h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">Build a day that fits your energy. Your tasks stay connected to the Tasks module.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[155px] flex-1 text-xs text-[var(--color-muted)]">
            Choose a day
            <input
              aria-label="Choose a day"
              type="date"
              className={`${inputClassName} mt-1`}
              value={dateKey}
              onChange={(event) => setDateKey(event.target.value || localDateKey())}
            />
          </label>
          <Button type="button" variant="secondary" size="sm" onClick={() => setDateKey(localDateKey())}>
            Plan current day
          </Button>
        </div>
      </header>

      {schedulingError && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(schedulingError, 'Could not update your day plan.')}
        </p>
      )}

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">Your day templates</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Save an On day, Off day, or any rhythm you want to reuse.</p>
          </div>
          <Button type="button" size="sm" onClick={startCreateTemplate}>Create template</Button>
        </div>

        {templates.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => (
              <article key={template._id} className="min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3">
                <h3 className="truncate text-sm font-medium text-[var(--color-text)]">{template.name}</h3>
                <p className="mt-1 text-xs text-[var(--color-muted)]">{template.blocks.length} time blocks</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!plan && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={createPlanMutation.isPending}
                      onClick={() => createPlanMutation.mutate(template._id)}
                    >
                      Use for this day
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" onClick={() => startEditTemplate(template)}>Edit</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setTemplateToDelete(template)}>Delete</Button>
                </div>
              </article>
            ))}
          </div>
        )}

        {isTemplateFormOpen && (
          <form onSubmit={saveTemplate} className="mt-4 space-y-3 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex-1 text-xs text-[var(--color-muted)]">
                Template name
                <input
                  required
                  maxLength={60}
                  className={`${inputClassName} mt-1`}
                  value={templateDraftValue.name}
                  onChange={(event) => setTemplateDraftValue((current) => ({ ...current, name: event.target.value }))}
                  placeholder="On day, Off day..."
                />
              </label>
            </div>
            <div className="space-y-2">
              {templateDraftValue.blocks.map((block, index) => (
                <div key={index} className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_140px_140px_auto]">
                  <input
                    required
                    maxLength={80}
                    className={`${inputClassName} col-span-2 sm:col-span-1`}
                    aria-label={`Block ${index + 1} name`}
                    value={block.title}
                    onChange={(event) => updateBlock(index, 'title', event.target.value)}
                    placeholder="Block name"
                  />
                  <input required type="time" aria-label={`Block ${index + 1} start time`} className={inputClassName} value={block.startTime} onChange={(event) => updateBlock(index, 'startTime', event.target.value)} />
                  <input required type="time" aria-label={`Block ${index + 1} end time`} className={inputClassName} value={block.endTime} onChange={(event) => updateBlock(index, 'endTime', event.target.value)} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={templateDraftValue.blocks.length === 1}
                    onClick={() => setTemplateDraftValue((current) => ({
                      ...current,
                      blocks: current.blocks.filter((_, blockIndex) => blockIndex !== index),
                    }))}
                    aria-label={`Remove block ${index + 1}`}
                  >Remove</Button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={templateDraftValue.blocks.length >= 24}
              onClick={() => setTemplateDraftValue((current) => ({
                ...current,
                blocks: [...current.blocks, { title: '', startTime: '16:30', endTime: '17:30' }],
              }))}
            >Add time block</Button>
            {templateMutationError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(templateMutationError, 'Could not save this template.')}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setIsTemplateFormOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={createTemplateMutation.isPending || updateTemplateMutation.isPending}>
                {editingTemplate ? 'Save changes' : 'Save template'}
              </Button>
            </div>
          </form>
        )}
      </section>

      {plan ? (
        <section className="space-y-4">
          <div className="rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">{plan.templateNameSnapshot} plan</p>
                <h2 className="mt-1 text-lg font-semibold text-[var(--color-text)]">Your timeline</h2>
              </div>
              <span className="rounded-full bg-[var(--color-accent)]/15 px-3 py-1 text-xs font-medium text-[var(--color-accent)]">
                {blockCount ? `${completedCount} / ${blockCount} tasks complete` : 'No tasks scheduled yet'}
              </span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)]" aria-label={`${progressPercent}% complete`}>
              <div className="h-full rounded-full bg-[var(--color-accent)] transition-[width]" style={{ width: `${progressPercent}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'First step', done: completedCount >= 1 },
                { label: 'Halfway there', done: blockCount > 0 && completedCount >= Math.ceil(blockCount / 2) },
                { label: 'Day cleared · +20 XP', done: Boolean(plan.progress?.complete) },
              ].map((milestone) => (
                <div key={milestone.label} className={`rounded-[var(--radius-control)] p-2 text-[11px] sm:text-xs ${milestone.done ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]' : 'bg-[var(--color-surface-2)] text-[var(--color-muted)]'}`}>
                  <span aria-hidden="true">{milestone.done ? '✓ ' : '◇ '}</span>{milestone.label}
                </div>
              ))}
            </div>
            {plan.progress?.complete && (
              <p className="mt-3 text-center text-xs text-[var(--color-success)]">Every planned task is complete. Your day-plan bonus is awarded once.</p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text)]">Time-block quests</h2>
              <p className="mt-1 text-xs text-[var(--color-muted)]">Assign open Tasks to a block. Completing a task here also updates Tasks.</p>
            </div>
            <label className="text-xs text-[var(--color-muted)] sm:w-64">
              Find a task
              <input className={`${inputClassName} mt-1`} value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} placeholder="Search open tasks" />
            </label>
          </div>
          {tasksQuery.error && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(tasksQuery.error, 'Could not load open tasks.')}</p>}

          <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-[var(--color-line)]">
            {plan.blocks.map((block, index) => {
              const task = block.taskId;
              const taskIsDone = task?.status === 'done';
              const blockTaskId = task?._id || '';
              return (
                <li key={`${block.startTime}-${index}`} className="relative pl-11">
                  <span className={`absolute left-3 top-4 h-3.5 w-3.5 rounded-full border-2 ${taskIsDone ? 'border-[var(--color-success)] bg-[var(--color-success)]' : 'border-[var(--color-accent)] bg-[var(--color-surface)]'}`} />
                  <article className="rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--color-accent)]">{formatTime(block.startTime)} – {formatTime(block.endTime)}</p>
                      <span className="text-xs text-[var(--color-muted)]">{block.title}</span>
                    </div>
                    {task ? (
                      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <h3 className={`break-words text-sm font-medium ${taskIsDone ? 'text-[var(--color-muted)] line-through' : 'text-[var(--color-text)]'}`}>{task.title}</h3>
                          <p className="mt-1 text-xs text-[var(--color-muted)]">{task.priority || 'Normal'} priority · {taskIsDone ? 'Completed' : 'Open'}</p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {!taskIsDone && task.taskType === 'complex' ? (
                            <Link className="inline-flex items-center rounded-[var(--radius-control)] border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-text)] no-underline hover:bg-[var(--color-surface-2)]" to={`/app/tasks/${blockTaskId}`}>Open subtasks</Link>
                          ) : !taskIsDone && (
                            <Button type="button" size="sm" disabled={completeTaskMutation.isPending} onClick={() => completeTaskMutation.mutate(blockTaskId)}>Complete task</Button>
                          )}
                          <Button type="button" variant="ghost" size="sm" disabled={assignTaskMutation.isPending} onClick={() => assignTaskMutation.mutate({ blockIndex: index, taskId: null })}>Unassign</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 text-xs text-[var(--color-muted)]">
                        <p id={`task-picker-label-${index}`}>Add a task to this block</p>
                        <div className="mt-1">
                          <button
                            type="button"
                            aria-expanded={openTaskPicker === index}
                            aria-controls={`task-picker-options-${index}`}
                            aria-labelledby={`task-picker-label-${index}`}
                            className={`${inputClassName} flex min-h-10 items-center justify-between gap-2 text-left`}
                            disabled={assignTaskMutation.isPending || tasksQuery.isPending}
                            onClick={() => setOpenTaskPicker((current) => current === index ? null : index)}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {assignTaskMutation.isPending ? 'Saving task…' : tasksQuery.isPending ? 'Loading open tasks…' : 'Choose an open task'}
                            </span>
                            <span aria-hidden="true" className="shrink-0 text-[var(--color-muted)]">⌄</span>
                          </button>
                          {openTaskPicker === index && (
                            <div
                              id={`task-picker-options-${index}`}
                              className="mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] p-1"
                            >
                              {openTasks.length ? (
                              openTasks.map((option) => (
                                <button
                                  key={option._id}
                                  type="button"
                                  disabled={assignTaskMutation.isPending}
                                  className="min-h-11 w-full rounded-[var(--radius-control)] px-3 py-2 text-left text-sm text-[var(--color-text)] hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50"
                                  onClick={() => {
                                    setOpenTaskPicker(null);
                                    assignTaskMutation.mutate({ blockIndex: index, taskId: option._id });
                                  }}
                                >
                                  <span className="block break-words">{option.title}</span>
                                </button>
                              ))
                            ) : (
                                <p className="px-3 py-2 text-xs text-[var(--color-muted)]">No matching open tasks</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
          {openTasks.length === 0 && !tasksQuery.isPending && (
            <p className="text-center text-sm text-[var(--color-muted)]">No open tasks found. Create one in <Link className="text-[var(--color-accent)] underline" to="/app/tasks">Tasks</Link>, then come back to schedule it.</p>
          )}
        </section>
      ) : (
        <section className="rounded-[var(--radius-popover)] border border-dashed border-[var(--color-line)] px-4 py-8 text-center sm:px-8">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[var(--color-accent)]/15 text-xs font-bold tracking-wider text-[var(--color-accent)]" aria-hidden="true">DAY</div>
          <h2 className="mt-3 text-lg font-semibold text-[var(--color-text)]">Give this day a shape</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--color-muted)]">Choose a saved On day or Off day template above. Then turn its time blocks into small quests by connecting your existing tasks.</p>
          {templates.length === 0 && <p className="mt-4 text-xs text-[var(--color-muted)]">Start by creating a template with the button above.</p>}
        </section>
      )}

      <ConfirmModal
        isOpen={Boolean(templateToDelete)}
        title="Delete day template?"
        message="This removes the reusable template. Day plans already created from it will keep their saved time blocks."
        confirmText="Delete template"
        loading={deleteTemplateMutation.isPending}
        error={deleteTemplateMutation.error ? getApiErrorMessage(deleteTemplateMutation.error, 'Could not delete the template.') : undefined}
        onCancel={() => setTemplateToDelete(null)}
        onConfirm={() => deleteTemplateMutation.mutate(templateToDelete._id)}
      />
    </div>
  );
}
