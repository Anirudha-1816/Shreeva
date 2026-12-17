import  { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { Card } from '../../Components/Card';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { EmptyState } from '../../Components/EmptyState';
import { Input } from '../../Components/Input';

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const createEmptySplit = () => ({
  name: '',
  days: WEEKDAYS.map((day) => ({
    day,
    title: '',
    isRest: false,
    exercises: [],
  })),
});

const toSplitForm = (split) => ({
  name: split.name,
  days: WEEKDAYS.map((day) => {
    const savedDay = split.days.find((item) => item.day === day);
    return {
      day,
      title: savedDay?.title || '',
      isRest: savedDay?.isRest || false,
      exercises: (savedDay?.exercises || []).map((exercise) => ({
        name: exercise.name,
        sets: exercise.sets,
        minReps: exercise.minReps,
        maxReps: exercise.maxReps,
        description: exercise.description || '',
      })),
    };
  }),
});

export default function WorkoutSplitsView() {
  const queryClient = useQueryClient();
  const [selectedPredefinedId, setSelectedPredefinedId] = useState('');
  const [selectedPredefinedSplit, setSelectedPredefinedSplit] = useState(null);
  const [activationTarget, setActivationTarget] = useState(null);
  const [formMode, setFormMode] = useState(null);
  const [editingSplitId, setEditingSplitId] = useState(null);
  const [form, setForm] = useState(createEmptySplit);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState('');
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' })
    .format(new Date())
    .toLowerCase();
  const canChangeActivePlan = ['monday', 'saturday', 'sunday'].includes(weekday);

  const {
    data: predefinedSplits = [],
    isPending: predefinedSplitsPending,
    error: predefinedSplitsError,
    refetch: refetchPredefinedSplits,
  } = useQuery({
    queryKey: ['fitness', 'predefined-splits'],
    queryFn: ({ signal }) => fitnessApi.getPredefinedSplits({ signal }),
  });

  const {
    data: splits = [],
    isPending: splitsPending,
    error: splitsError,
    refetch: refetchSplits,
  } = useQuery({
    queryKey: ['fitness', 'splits'],
    queryFn: ({ signal }) => fitnessApi.getSplits({ signal }),
  });
  const activePlan = splits.find((split) => split.isActive);

  const refreshSplits = () => queryClient.invalidateQueries({ queryKey: ['fitness', 'splits'] });

  const usePredefinedMutation = useMutation({
    mutationFn: (predefinedId) => fitnessApi.usePredefinedSplit(predefinedId, { timeZone }),
    onSuccess: () => {
      refreshSplits();
      setSelectedPredefinedSplit(null);
      setActivationTarget(null);
      setNotice('Training plan added and activated. It’s ready for your next workout.');
    },
    onError: () => setActivationTarget(null),
  });

  const createSplitMutation = useMutation({
    mutationFn: (data) => fitnessApi.createSplit(data),
    onSuccess: () => {
      refreshSplits();
      setFormMode(null);
      setForm(createEmptySplit());
      setFormError('');
      setNotice('Your training plan has been created.');
    },
  });

  const updateSplitMutation = useMutation({
    mutationFn: ({ id, data }) => fitnessApi.updateSplit(id, data),
    onSuccess: () => {
      refreshSplits();
      setFormMode(null);
      setEditingSplitId(null);
      setForm(createEmptySplit());
      setFormError('');
      setNotice('Your training plan has been updated.');
    },
  });

  const deleteSplitMutation = useMutation({
    mutationFn: (id) => fitnessApi.deleteSplit(id),
    onSuccess: () => {
      refreshSplits();
      setDeleteTarget(null);
      setNotice('Training plan deleted.');
    },
  });

  const setActiveMutation = useMutation({
    mutationFn: (id) => fitnessApi.setActiveSplit(id, { timeZone }),
    onSuccess: () => {
      refreshSplits();
      setActivationTarget(null);
      setNotice('Your active training plan has been updated.');
    },
    onError: () => setActivationTarget(null),
  });

  function confirmPlanChange() {
    if (!activationTarget) return;
    if (activationTarget.type === 'predefined') {
      usePredefinedMutation.mutate(activationTarget.id);
      return;
    }
    setActiveMutation.mutate(activationTarget.id);
  }

  function updateDay(dayIndex, changes) {
    setForm((current) => ({
      ...current,
      days: current.days.map((day, index) => (
        index === dayIndex ? { ...day, ...changes } : day
      )),
    }));
  }

  function updateExercise(dayIndex, exerciseIndex, changes) {
    setForm((current) => ({
      ...current,
      days: current.days.map((day, index) => (
        index === dayIndex
          ? {
            ...day,
            exercises: day.exercises.map((exercise, itemIndex) => (
              itemIndex === exerciseIndex ? { ...exercise, ...changes } : exercise
            )),
          }
          : day
      )),
    }));
  }

  function startCreate() {
    setForm(createEmptySplit());
    setEditingSplitId(null);
    setFormError('');
    setNotice('');
    setFormMode('create');
  }

  function startEdit(split) {
    setForm(toSplitForm(split));
    setEditingSplitId(split._id);
    setFormError('');
    setNotice('');
    setFormMode('edit');
  }

  function submitSplit(event) {
    event.preventDefault();
    const data = {
      name: form.name.trim(),
      days: form.days.map((day) => ({
        ...day,
        title: day.title.trim(),
        exercises: day.isRest ? [] : day.exercises.map((exercise) => ({
          ...exercise,
          name: exercise.name.trim(),
          description: exercise.description.trim(),
        })),
      })),
    };

    const invalidExercise = data.days.some((day) => day.exercises.some((exercise) => (
      !exercise.name || exercise.sets < 1 || exercise.minReps < 1
      || exercise.maxReps < exercise.minReps
    )));
    if (!data.name) {
      setFormError('Give your training plan a name.');
      return;
    }
    if (invalidExercise) {
      setFormError('For each exercise, add a name, at least one set, and a valid minimum-to-maximum rep range.');
      return;
    }

    setFormError('');
    if (formMode === 'edit') {
      updateSplitMutation.mutate({ id: editingSplitId, data });
    } else {
      createSplitMutation.mutate(data);
    }
  }

  const isSaving = createSplitMutation.isPending || updateSplitMutation.isPending;
  const operationError = usePredefinedMutation.error
    || createSplitMutation.error
    || updateSplitMutation.error
    || deleteSplitMutation.error
    || setActiveMutation.error;

  if (selectedPredefinedSplit) {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              className="text-sm text-[var(--color-muted)] hover:text-white"
              onClick={() => setSelectedPredefinedSplit(null)}
            >
              Back to training plans
            </button>
            <h2 className="mt-2 text-xl font-semibold text-white">{selectedPredefinedSplit.name}</h2>
            <p className="text-sm text-[var(--color-muted)]">Ready-made training plan</p>
          </div>
          <Button
            variant="primary"
            disabled={!canChangeActivePlan || usePredefinedMutation.isPending}
            onClick={() => setActivationTarget({
              type: 'predefined',
              id: selectedPredefinedSplit.id,
              name: selectedPredefinedSplit.name,
            })}
          >
            {usePredefinedMutation.isPending ? 'Setting up your plan...' : 'Use this plan'}
          </Button>
        </div>
        {!canChangeActivePlan && (
          <p className="text-sm text-[var(--color-muted)]">
            You can change your active plan on Monday, Saturday, or Sunday. You can still preview plans today.
          </p>
        )}
        {usePredefinedMutation.error && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(usePredefinedMutation.error, 'Could not set up this training plan. Please try again.')}
          </p>
        )}
        {selectedPredefinedSplit.days.map((day) => (
          <Card key={day.day} className="p-4">
            <div className="mb-3">
              <p className="text-xs uppercase tracking-wider text-[var(--color-muted)]">
                {day.day.charAt(0).toUpperCase() + day.day.slice(1)}
              </p>
              <h3 className="font-medium text-white">{day.title}</h3>
            </div>
            {day.isRest ? (
              <p className="text-sm text-[var(--color-muted)]">Recovery day</p>
            ) : (
              <div className="space-y-2">
                {day.exercises.map((exercise) => (
                  <div key={exercise.name} className="flex flex-wrap justify-between gap-2 border-t border-[var(--color-line)] pt-2">
                    <div>
                      <p className="text-sm text-white">{exercise.name}</p>
                      {exercise.description && (
                        <p className="text-xs text-[var(--color-muted)]">{exercise.description}</p>
                      )}
                    </div>
                    <p className="text-sm text-[var(--color-muted)]">
                      {exercise.sets} sets - {exercise.minReps}-{exercise.maxReps} reps
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </section>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-white">
            {formMode ? (formMode === 'edit' ? 'Edit your training plan' : 'Create a training plan') : 'Training plans'}
          </h2>
          {!formMode && (
            <p className="mt-1 text-sm text-[var(--color-muted)]">Start with a ready-made plan or build one around your goals.</p>
          )}
        </div>

        {notice && <p role="status" className="text-sm text-[var(--color-success)]">{notice}</p>}
        {!canChangeActivePlan && (
          <p className="rounded-lg border border-[var(--color-line)] p-3 text-sm text-[var(--color-muted)]">
            Active plans can be changed on Monday, Saturday, or Sunday. You can still create or edit your plans today.
          </p>
        )}
        {operationError && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(operationError, 'Could not update your training plan. Please try again.')}
          </p>
        )}

        {formMode ? (
          <form onSubmit={submitSplit} className="space-y-4">
            <Input
              label="Plan name"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              maxLength={120}
              required
            />
            {form.days.map((day, dayIndex) => (
              <Card key={day.day} className="space-y-4 p-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex-1">
                    <p className="mb-2 text-xs uppercase tracking-wider text-[var(--color-muted)]">
                      {day.day.charAt(0).toUpperCase() + day.day.slice(1)}
                    </p>
                    <Input
                      label="Workout focus"
                      value={day.title}
                      onChange={(event) => updateDay(dayIndex, { title: event.target.value })}
                      maxLength={120}
                    />
                  </div>
                  <label className="flex items-center gap-2 pb-2 text-sm text-white">
                    <input
                      type="checkbox"
                      checked={day.isRest}
                      onChange={(event) => updateDay(dayIndex, {
                        isRest: event.target.checked,
                        exercises: event.target.checked ? [] : day.exercises,
                      })}
                    />
                    Recovery day
                  </label>
                </div>

                {!day.isRest && (
                  <div className="space-y-3">
                    {day.exercises.map((exercise, exerciseIndex) => (
                      <div key={exerciseIndex} className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--color-line)] p-3 md:grid-cols-2">
                        <Input
                          label="Exercise"
                          value={exercise.name}
                          onChange={(event) => updateExercise(dayIndex, exerciseIndex, { name: event.target.value })}
                          maxLength={120}
                          required
                        />
                        <Input
                          label="Exercise note (optional)"
                          value={exercise.description}
                          onChange={(event) => updateExercise(dayIndex, exerciseIndex, { description: event.target.value })}
                          maxLength={500}
                        />
                        <Input
                          label="Sets"
                          type="number"
                          min="1"
                          step="1"
                          value={exercise.sets}
                          onChange={(event) => updateExercise(dayIndex, exerciseIndex, { sets: Number(event.target.value) })}
                          required
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            label="Minimum reps"
                            type="number"
                            min="1"
                            step="1"
                            value={exercise.minReps}
                            onChange={(event) => updateExercise(dayIndex, exerciseIndex, { minReps: Number(event.target.value) })}
                            required
                          />
                          <Input
                            label="Maximum reps"
                            type="number"
                            min={exercise.minReps}
                            step="1"
                            value={exercise.maxReps}
                            onChange={(event) => updateExercise(dayIndex, exerciseIndex, { maxReps: Number(event.target.value) })}
                            required
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          className="justify-self-start text-[var(--color-danger)]"
                          onClick={() => updateDay(dayIndex, {
                            exercises: day.exercises.filter((_, index) => index !== exerciseIndex),
                          })}
                        >
                          Remove exercise
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => updateDay(dayIndex, {
                        exercises: [...day.exercises, {
                          name: '',
                          sets: 3,
                          minReps: 8,
                          maxReps: 12,
                          description: '',
                        }],
                      })}
                    >
                      Add exercise
                    </Button>
                  </div>
                )}
              </Card>
            ))}
            {formError && <p role="alert" className="text-sm text-[var(--color-danger)]">{formError}</p>}
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={isSaving}>
                {isSaving ? 'Saving...' : formMode === 'edit' ? 'Save changes' : 'Save plan'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setFormMode(null)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <Card className="space-y-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-medium text-white">Ready-made plans</h3>
                <Button variant="primary" onClick={startCreate}>Create your own plan</Button>
              </div>
              {predefinedSplitsError ? (
                <div role="alert" className="text-sm text-[var(--color-danger)]">
                  <p>{getApiErrorMessage(predefinedSplitsError, 'Could not load ready-made plans. Please try again.')}</p>
                  <button type="button" className="mt-1 underline" onClick={() => refetchPredefinedSplits()}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <Input
                    as="select"
                    label="Choose a ready-made plan"
                    value={selectedPredefinedId}
                    onChange={(event) => setSelectedPredefinedId(event.target.value)}
                    disabled={predefinedSplitsPending}
                  >
                    <option value="">
                      {predefinedSplitsPending ? 'Loading ready-made plans...' : 'Select a plan'}
                    </option>
                    {predefinedSplits.map((split) => (
                      <option key={split.id} value={split.id}>{split.name}</option>
                    ))}
                  </Input>
                  <Button
                    variant="secondary"
                    disabled={!selectedPredefinedId || predefinedSplitsPending}
                    onClick={() => {
                      const split = predefinedSplits.find(({ id }) => id === selectedPredefinedId);
                      if (split) setSelectedPredefinedSplit(split);
                    }}
                  >
                    Preview plan
                  </Button>
                </>
              )}
            </Card>

            <section className="space-y-3">
              <h3 className="font-medium text-white">Your plans</h3>
              {splitsPending ? (
                <p className="text-sm text-[var(--color-muted)]">Loading your plans...</p>
              ) : splitsError ? (
                <div role="alert" className="text-sm text-[var(--color-danger)]">
                  <p>{getApiErrorMessage(splitsError, 'Could not load your saved plans. Please try again.')}</p>
                  <button type="button" className="mt-1 underline" onClick={() => refetchSplits()}>
                    Try again
                  </button>
                </div>
              ) : splits.length === 0 ? (
                <EmptyState title="No training plans yet" description="Create your own plan or choose a ready-made one to get started." />
              ) : (
                <div className="space-y-3">
                  {splits.map((split) => {
                    const trainingDayCount = split.days.filter((day) => !day.isRest).length;
                    return (
                      <Card key={split._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <h4 className="font-medium text-white">{split.name}</h4>
                          <p className="text-xs text-[var(--color-muted)]">
                            {trainingDayCount} {trainingDayCount === 1 ? 'training day' : 'training days'}
                            {split.isActive ? ' · Active plan' : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={split.isActive || !canChangeActivePlan || setActiveMutation.isPending}
                            onClick={() => setActivationTarget({
                              type: 'saved',
                              id: split._id,
                              name: split.name,
                            })}
                          >
                            {split.isActive ? 'Active plan' : 'Make active'}
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => startEdit(split)}>Edit</Button>
                          <Button size="sm" variant="danger" onClick={() => setDeleteTarget(split)}>Delete</Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete this training plan?"
        message={deleteTarget ? `“${deleteTarget.name}” will be permanently deleted. This cannot be undone.` : ''}
        confirmText="Delete plan"
        onConfirm={() => deleteSplitMutation.mutate(deleteTarget._id)}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteSplitMutation.isPending}
      />
      <ConfirmModal
        isOpen={Boolean(activationTarget)}
        title="Change your active training plan?"
        message={activationTarget
          ? `Set “${activationTarget.name}” as your active plan?${activePlan && activationTarget.id !== activePlan._id ? ` This will replace “${activePlan.name}”.` : ''} Active plans can only be changed on Monday, Saturday, or Sunday.`
          : ''}
        confirmText="Change plan"
        onConfirm={confirmPlanChange}
        onCancel={() => setActivationTarget(null)}
        loading={usePredefinedMutation.isPending || setActiveMutation.isPending}
      />
    </>
  );
}