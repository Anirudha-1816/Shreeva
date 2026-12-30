import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { Card } from '../../Components/Card';
import { EmptyState } from '../../Components/EmptyState';
import { Input } from '../../Components/Input';
import { useDialogFocus } from '../../Components/useDialogFocus';
import { HoldButton } from '../../motion/HoldButton';

const LBS_PER_KG = 2.20462;
const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || '');

const getDateKey = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const isIncompleteLegacyWorkout = (workout) => (
  !workout.sets?.length || workout.sets.some((set) => (
    set.reps === undefined
    && set.duration === undefined
    && set.durationSeconds === undefined
    && set.distanceMeters === undefined
  ))
);

const groupHistoryRows = (workouts, sessions, skippedDays) => {
  const rows = new Map();
  const historySessions = sessions.filter(
    (session) => session.status === 'completed' || session.status === 'skipped'
  );
  const sessionIds = new Set(historySessions.map((session) => session.sessionId));

  historySessions.forEach((session) => {
    const date = session.startedAt || session.workoutDate;
    rows.set(`session:${session.sessionId}`, {
      key: `session:${session.sessionId}`,
      date,
      dateKey: getDateKey(date),
      status: session.status,
      sessionRecord: session,
      exercises: session.sessionExercises || [],
    });
  });

  workouts
    .filter((workout) => !workout.sessionId || !sessionIds.has(workout.sessionId))
    .forEach((workout) => {
      const dateKey = getDateKey(workout.workoutDate);
      const key = workout.sessionId
        ? `legacy:${workout.sessionId}`
        : `legacy:${dateKey}`;
      if (!rows.has(key)) {
        rows.set(key, {
          key,
          date: workout.workoutDate,
          dateKey,
          status: 'completed',
          workouts: [],
          exercises: [],
        });
      }
      const row = rows.get(key);
      row.workouts.push(workout);
      row.date = new Date(workout.workoutDate) < new Date(row.date)
        ? workout.workoutDate
        : row.date;
      row.dateKey = getDateKey(row.date);
      row.exercises.push({
        exerciseName: workout.exerciseName,
        trackingType: workout.trackingType || 'reps',
        notes: workout.notes || '',
        sets: workout.sets || [],
        weightUnit: workout.weightUnit || 'kg',
      });
      if (isIncompleteLegacyWorkout(workout)) row.status = 'incomplete';
    });

  skippedDays.forEach((day) => {
    if (day.status !== 'skipped') return;
    const hasSessionSkip = [...rows.values()].some(
      (row) => row.dateKey === day.dateKey && row.status === 'skipped'
    );
    if (hasSessionSkip) return;
    rows.set(`skip:${day.dateKey}`, {
      key: `skip:${day.dateKey}`,
      date: `${day.dateKey}T12:00:00`,
      dateKey: day.dateKey,
      status: 'skipped',
      splitName: day.splitName,
      exercises: [],
      skippedExercises: day.skippedExercises || [],
    });
  });

  return [...rows.values()].sort((first, second) => new Date(second.date) - new Date(first.date));
};

const getRowVolumeKg = (row) => row.exercises.reduce((total, exercise) => (
  total + (exercise.sets || []).reduce((exerciseTotal, set) => {
    if (row.status === 'skipped' || set.completed === false) return exerciseTotal;
    const weightKg = set.weightKg !== undefined
      ? set.weightKg
      : set.weight === undefined
        ? 0
        : exercise.weightUnit === 'lbs' ? set.weight / LBS_PER_KG : set.weight;
    return exerciseTotal + weightKg * (set.reps || 0);
  }, 0)
), 0);

const getRowDuration = (row) => {
  if (row.sessionRecord?.endedAt) {
    return Math.max(
      0,
      Math.round((
        new Date(row.sessionRecord.endedAt).getTime()
        - new Date(row.sessionRecord.startedAt).getTime()
      ) / 60000)
    );
  }
  return Math.max(0, ...((row.workouts || []).map((workout) => workout.duration || 0)));
};

const getWeekStart = (dateValue) => {
  const date = new Date(dateValue);
  date.setHours(0, 0, 0, 0);
  const dayOffset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - dayOffset);
  return date;
};

function CompletedSessionEditor({ session, weightUnit, onCancel, onSave, pending, error }) {
  const dialogRef = useDialogFocus(true, () => {
    if (!pending) onCancel();
  });
  const [exercises, setExercises] = useState(() => (
    (session.sessionExercises || []).map((exercise) => ({
      ...exercise,
      sets: (exercise.sets || []).map((set) => ({ ...set })),
    }))
  ));
  const [notes, setNotes] = useState(session.notes || '');

  const updateSet = (exerciseIndex, setIndex, field, value) => {
    setExercises((current) => current.map((exercise, index) => (
      index !== exerciseIndex
        ? exercise
        : {
          ...exercise,
          sets: exercise.sets.map((set, itemIndex) => {
            if (itemIndex !== setIndex) return set;
            if (value === '') return { ...set, [field]: undefined };
            const number = Number(value);
            return { ...set, [field]: Number.isFinite(number) ? number : undefined };
          }),
        }
    )));
  };

  const removeSet = (exerciseIndex, setIndex) => {
    setExercises((current) => current.map((exercise, index) => (
      index === exerciseIndex
        ? { ...exercise, sets: exercise.sets.filter((_set, itemIndex) => itemIndex !== setIndex) }
        : exercise
    )));
  };

  const save = (event) => {
    event.preventDefault();
    onSave({
      revision: session.revision,
      notes,
      exercises: exercises.map((exercise) => ({
        ...(exercise.exerciseId ? { exerciseId: exercise.exerciseId } : {}),
        ...(exercise.customExerciseId ? { customExerciseId: exercise.customExerciseId } : {}),
        ...(exercise.planExerciseIndex !== undefined
          ? { planExerciseIndex: exercise.planExerciseIndex }
          : {}),
        notes: exercise.notes || '',
        sets: exercise.sets.map((set) => ({
          completed: true,
          ...(set.reps !== undefined ? { reps: Number(set.reps) } : {}),
          ...(set.weightKg !== undefined ? { weightKg: Number(set.weightKg) } : {}),
          ...(set.durationSeconds !== undefined
            ? { durationSeconds: Number(set.durationSeconds) }
            : {}),
          ...(set.distanceMeters !== undefined
            ? { distanceMeters: Number(set.distanceMeters) }
            : {}),
          ...(set.targetMinReps !== undefined ? { targetMinReps: set.targetMinReps } : {}),
          ...(set.targetMaxReps !== undefined ? { targetMaxReps: set.targetMaxReps } : {}),
          ...(set.notes ? { notes: set.notes } : {}),
        })),
      })),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <form
        ref={dialogRef}
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-workout-title"
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-2xl sm:p-5"
      >
        <div>
          <h2 id="edit-workout-title" className="text-lg font-semibold text-white">Edit workout</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Saved exercise values update only. XP and rewards are not recalculated.
          </p>
        </div>
        {exercises.map((exercise, exerciseIndex) => (
          <Card key={`${exercise.exerciseName}-${exerciseIndex}`} className="space-y-3 p-3">
            <h3 className="font-medium text-white">{exercise.exerciseName}</h3>
            {(exercise.sets || []).map((set, setIndex) => (
              <div key={`${exerciseIndex}-${setIndex}`} className="flex flex-wrap items-end gap-2 border-t border-[var(--color-line)] pt-3">
                <span className="pb-2 text-xs text-[var(--color-muted)]">Set {setIndex + 1}</span>
                {exercise.trackingType === 'duration' ? (
                  <Input
                    label="Seconds"
                    type="number"
                    min="1"
                    value={set.durationSeconds ?? ''}
                    onChange={(event) => updateSet(exerciseIndex, setIndex, 'durationSeconds', event.target.value)}
                  />
                ) : exercise.trackingType === 'distance' ? (
                  <Input
                    label="Distance (m)"
                    type="number"
                    min="1"
                    value={set.distanceMeters ?? ''}
                    onChange={(event) => updateSet(exerciseIndex, setIndex, 'distanceMeters', event.target.value)}
                  />
                ) : (
                  <>
                    <Input
                      label="Reps"
                      type="number"
                      min="1"
                      value={set.reps ?? ''}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, 'reps', event.target.value)}
                    />
                    <Input
                      label={`Weight (${weightUnit})`}
                      type="number"
                      min="0"
                      step="0.5"
                      value={set.weightKg === undefined
                        ? ''
                        : weightUnit === 'lbs'
                          ? Number((set.weightKg * LBS_PER_KG).toFixed(2))
                          : set.weightKg}
                      onChange={(event) => updateSet(
                        exerciseIndex,
                        setIndex,
                        'weightKg',
                        event.target.value === ''
                          ? ''
                          : weightUnit === 'lbs'
                            ? Number(event.target.value) / LBS_PER_KG
                            : event.target.value
                      )}
                    />
                  </>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => removeSet(exerciseIndex, setIndex)}
                >
                  Remove set
                </Button>
              </div>
            ))}
            <Input
              label="Exercise note"
              value={exercise.notes || ''}
              onChange={(event) => setExercises((current) => current.map((entry, index) => (
                index === exerciseIndex ? { ...entry, notes: event.target.value } : entry
              )))}
            />
          </Card>
        ))}
        <Input label="Workout note" value={notes} onChange={(event) => setNotes(event.target.value)} />
        {error && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not save your workout changes.')}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</Button>
        </div>
      </form>
    </div>
  );
}

export default function WorkoutHistoryView({
  workouts,
  sessions,
  skippedDays,
  weightUnit,
  isTodayCompleted = false,
  onDeleteProgress,
  onRepeatStarted,
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [exerciseFilter, setExerciseFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedKey, setExpandedKey] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState('');
  const rows = useMemo(
    () => groupHistoryRows(workouts, sessions, skippedDays),
    [skippedDays, sessions, workouts]
  );

  const editMutation = useMutation({
    mutationFn: ({ sessionId, data }) => fitnessApi.editCompletedWorkoutSession(sessionId, data),
    onSuccess: async () => {
      setEditing(null);
      setNotice('Workout changes saved. XP and rewards were left unchanged.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] }),
        queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] }),
      ]);
    },
  });
  const repeatMutation = useMutation({
    mutationFn: ({ sourceSessionId, weightUnit }) => fitnessApi.startWorkoutSession({
      sessionId: globalThis.crypto?.randomUUID?.()
        || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
          const random = Math.floor(Math.random() * 16);
          return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
        }),
      mode: 'repeat_last',
      sourceSessionId,
      weightUnit,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
      setNotice('Workout started from this history entry.');
      onRepeatStarted();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (sessionId) => fitnessApi.deleteWorkoutSession(sessionId),
    onSuccess: async () => {
      setDeleting(null);
      setNotice('Workout deleted. Earned XP was not changed.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] }),
        queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] }),
      ]);
    },
  });
  const deleteDialogRef = useDialogFocus(Boolean(deleting), () => {
    if (!deleteMutation.isPending) setDeleting(null);
  });

  const filteredRows = rows.filter((row) => {
    if (startDate && row.dateKey < startDate) return false;
    if (endDate && row.dateKey > endDate) return false;
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (exerciseFilter.trim()) {
      const search = exerciseFilter.trim().toLowerCase();
      if (!row.exercises.some((exercise) => exercise.exerciseName.toLowerCase().includes(search))) {
        return false;
      }
    }
    return true;
  });
  const weeks = useMemo(() => {
    const groups = new Map();
    filteredRows.forEach((row) => {
      const week = getWeekStart(row.date);
      const key = getDateKey(week);
      if (!groups.has(key)) groups.set(key, { key, week, rows: [] });
      groups.get(key).rows.push(row);
    });
    return [...groups.values()];
  }, [filteredRows]);

  const saveEdit = (data) => {
    if (!editing) return;
    editMutation.mutate({ sessionId: editing.sessionId, data });
  };
  const deleteTarget = deleting;

  return (
    <section className="space-y-4">
      {isTodayCompleted && (
        <p role="status" className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-muted)]">
          You completed today’s workout. You can start another one tomorrow.
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Workout history</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Completed, skipped, and incomplete entries from your records.
          </p>
        </div>
        <Button type="button" variant="danger" onClick={onDeleteProgress}>Delete all progress</Button>
      </div>
      {notice && <p role="status" className="text-sm text-[var(--color-muted)]">{notice}</p>}
      {(editMutation.error || repeatMutation.error || deleteMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(
            editMutation.error || repeatMutation.error || deleteMutation.error,
            'Could not complete that history action.'
          )}
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-4">
        <Input
          as="select"
          label="Status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="completed">Completed</option>
          <option value="skipped">Skipped</option>
          <option value="incomplete">Incomplete</option>
        </Input>
        <Input
          label="Exercise"
          value={exerciseFilter}
          onChange={(event) => setExerciseFilter(event.target.value)}
          placeholder="Filter by exercise"
        />
        <Input
          label="From"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <Input
          label="To"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </div>

      {!rows.length ? (
        <EmptyState
          icon="🏋️"
          title="Your progress starts here"
          description="Log a workout to begin building your history."
        />
      ) : !filteredRows.length ? (
        <EmptyState title="No matching workouts" description="Try changing the filters." />
      ) : weeks.map((week) => (
        <section key={week.key} className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--color-muted)]">
            Week of {week.week.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
          </h3>
          {week.rows.map((row) => {
            const expanded = expandedKey === row.key;
            const sessionId = row.sessionRecord?.sessionId || row.workouts?.[0]?.sessionId;
            const canRepeat = row.status === 'completed' && isUuid(sessionId);
            const volumeKg = getRowVolumeKg(row);
            const volume = weightUnit === 'lbs' ? volumeKg * LBS_PER_KG : volumeKg;
            const exerciseCount = row.exercises.length;
            const setCount = row.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
            const title = row.sessionRecord?.splitDayTitle
              || row.sessionRecord?.planNameSnapshot
              || row.splitName
              || [...new Set(row.exercises.map((exercise) => exercise.exerciseName))].slice(0, 2).join(' · ')
              || 'Workout';
            const badgeClass = row.status === 'completed'
              ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]'
              : row.status === 'incomplete'
                ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                : 'bg-[var(--color-surface-2)] text-[var(--color-muted)]';

            return (
              <Card key={row.key} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-[12rem] flex-1">
                    <h4 className="font-medium text-white">{title}</h4>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      {new Date(row.date).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                      {' · '}{getRowDuration(row)} min
                      {' · '}{Number(volume.toFixed(1))} {weightUnit}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs capitalize ${badgeClass}`}>
                    {row.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-line)] pt-3">
                  <span className="text-xs text-[var(--color-muted)]">
                    {exerciseCount} {exerciseCount === 1 ? 'exercise' : 'exercises'} · {setCount} {setCount === 1 ? 'set' : 'sets'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      aria-expanded={expanded}
                      onClick={() => setExpandedKey(expanded ? '' : row.key)}
                    >
                      {expanded ? 'Hide details' : 'Details'}
                    </Button>
                    {canRepeat && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          pending={repeatMutation.isPending && repeatMutation.variables?.sourceSessionId === sessionId}
                          pendingText="Starting…"
                          disabled={isTodayCompleted}
                          onClick={() => repeatMutation.mutate({ sourceSessionId: sessionId, weightUnit })}
                        >
                          Repeat
                        </Button>
                        {row.sessionRecord && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditing(row.sessionRecord)}
                          >
                            Edit
                          </Button>
                        )}
                        {!row.sessionRecord && (
                          <span className="self-center text-xs text-[var(--color-muted)]" title="Older workout entries do not have an editable session record.">
                            Edit unavailable
                          </span>
                        )}
                      </>
                    )}
                    {row.sessionRecord && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={deleteMutation.isPending}
                        onClick={() => setDeleting(row.sessionRecord)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
                {expanded && (
                  <div className="space-y-3 border-t border-[var(--color-line)] pt-3">
                    {row.exercises.map((exercise, exerciseIndex) => (
                      <div key={`${row.key}-${exerciseIndex}`} className="space-y-1">
                        <h5 className="text-sm font-medium text-white">{exercise.exerciseName}</h5>
                        {exercise.sets.map((set, index) => (
                          <p key={`${exerciseIndex}-${index}`} className="text-xs text-[var(--color-muted)]">
                            Set {index + 1}
                            {set.reps !== undefined ? ` · ${set.reps} reps` : ''}
                            {set.weightKg !== undefined
                              ? ` · ${Number((weightUnit === 'lbs' ? set.weightKg * LBS_PER_KG : set.weightKg).toFixed(1))} ${weightUnit}`
                              : set.weight !== undefined ? ` · ${set.weight} ${exercise.weightUnit}` : ''}
                            {set.durationSeconds !== undefined ? ` · ${set.durationSeconds} sec` : ''}
                            {set.duration !== undefined ? ` · ${set.duration} min` : ''}
                            {set.distanceMeters !== undefined ? ` · ${set.distanceMeters} m` : ''}
                            {set.completed === false ? ' · not completed' : ''}
                          </p>
                        ))}
                        {exercise.notes && (
                          <p className="text-xs italic text-[var(--color-muted)]">{exercise.notes}</p>
                        )}
                      </div>
                    ))}
                    {row.sessionRecord?.notes && (
                      <p className="text-sm text-[var(--color-muted)]">{row.sessionRecord.notes}</p>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      ))}

      {editing && (
        <CompletedSessionEditor
          key={editing.sessionId}
          session={editing}
          weightUnit={weightUnit}
          onCancel={() => setEditing(null)}
          onSave={saveEdit}
          pending={editMutation.isPending}
          error={editMutation.error}
        />
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div
            ref={deleteDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-session-title"
            tabIndex={-1}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-2xl sm:p-6"
          >
            <h2 id="delete-session-title" className="text-lg font-semibold text-white">
              Delete this workout?
            </h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              This removes the workout record. Earned XP will remain unchanged.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setDeleting(null)}>
                Keep workout
              </Button>
              <HoldButton
                ariaLabel="Press and hold to delete this workout"
                label="Hold to delete"
                disabled={deleteMutation.isPending}
                pending={deleteMutation.isPending}
                pendingText="Deleting…"
                onConfirm={() => deleteMutation.mutate(deleteTarget.sessionId)}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
