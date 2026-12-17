import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fitnessApi, settingsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';
import { ConfirmModal } from '../../Components/ConfirmModal';
import WorkoutSplitsView from './WorkoutSplitsView';

const isSameLocalDay = (dateValue) => {
  const date = new Date(dateValue);
  const today = new Date();
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
};

const getLocalDateKey = (dateValue) => {
  const date = new Date(dateValue);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getLocalWeekday = (dateValue = new Date()) => (
  ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][dateValue.getDay()]
);

const createSessionId = () => (
  globalThis.crypto?.randomUUID?.()
  || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  })
);

const groupWorkoutSessions = (workouts) => {
  const sessions = new Map();
  workouts.forEach((workout) => {
    const dateKey = getLocalDateKey(workout.workoutDate);
    const key = `${dateKey}:${workout.sessionId || 'legacy'}`;
    if (!sessions.has(key)) {
      sessions.set(key, {
        key,
        dateKey,
        workoutDate: workout.workoutDate,
        workouts: [],
      });
    }
    sessions.get(key).workouts.push(workout);
  });

  return [...sessions.values()]
    .map((session) => ({
      ...session,
      workouts: session.workouts.sort(
        (first, second) => new Date(first.workoutDate) - new Date(second.workoutDate)
      ),
    }))
    .sort((first, second) => new Date(second.workoutDate) - new Date(first.workoutDate));
};

const buildDailyHistory = (workouts, skippedDays) => {
  const sessionsByDate = new Map();
  groupWorkoutSessions(workouts).forEach((session) => {
    if (!sessionsByDate.has(session.dateKey)) sessionsByDate.set(session.dateKey, []);
    sessionsByDate.get(session.dateKey).push(session);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const historyDates = [
    ...workouts.map((workout) => new Date(workout.workoutDate)),
    ...skippedDays.map((status) => new Date(`${status.dateKey}T00:00:00`)),
  ];
  const oldestTimestamp = historyDates.reduce((timestamp, date) => (
    Math.min(timestamp, date.getTime())
  ), Number.POSITIVE_INFINITY);
  if (!historyDates.length) return [];

  const oldest = new Date(oldestTimestamp);
  oldest.setHours(0, 0, 0, 0);
  const daysToShow = Math.max(0, Math.round((
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
    - Date.UTC(oldest.getFullYear(), oldest.getMonth(), oldest.getDate())
  ) / 86400000));

  return Array.from({ length: daysToShow + 1 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    const dateKey = getLocalDateKey(date);
    return { date, dateKey, sessions: sessionsByDate.get(dateKey) || [] };
  });
};

function WorkoutSessionCard({ session, index }) {
  const setCount = session.workouts.reduce((total, workout) => total + (workout.sets?.length || 0), 0);
  const sessionDuration = session.workouts.find((workout) => workout.duration)?.duration;
  const hasSessionId = !session.key.endsWith(':legacy');
  const sessionTime = new Date(session.workoutDate).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <Card className="space-y-3 p-4 transition-colors duration-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-medium text-white">
            Workout session{hasSessionId ? ` ${index + 1}` : ''}
          </h4>
          {hasSessionId && (
            <p className="text-xs text-[var(--color-muted)]">{sessionTime}</p>
          )}
        </div>
        <span className="rounded-full bg-[var(--color-success)]/10 px-2.5 py-1 text-xs text-[var(--color-success)]">
          {session.workouts.length} {session.workouts.length === 1 ? 'exercise' : 'exercises'} · {setCount} {setCount === 1 ? 'set' : 'sets'}
          {sessionDuration ? ` · ${sessionDuration} min` : ''}
        </span>
      </div>
      <div className="space-y-3">
        {session.workouts.map((workout) => (
          <div key={workout._id} className="border-t border-[var(--color-line)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-sm font-medium text-white">{workout.exerciseName}</h5>
              <span className="text-xs text-[var(--color-muted)]">
                {workout.sets?.length || 0} {workout.sets?.length === 1 ? 'set' : 'sets'}
              </span>
            </div>
            {workout.splitDayTitle && (
              <p className="mt-1 text-xs text-[var(--color-muted)]">{workout.splitDayTitle}</p>
            )}
            {workout.sets?.length > 0 && (
              <ul className="mt-2 grid gap-1">
                {workout.sets.map((set, setIndex) => (
                  <li key={`${workout._id}-set-${setIndex}`} className="text-xs text-[var(--color-muted)]">
                    Set {setIndex + 1} · {set.reps} reps
                    {set.plannedMinReps && set.plannedMaxReps
                      ? ` · target ${set.plannedMinReps}-${set.plannedMaxReps}`
                      : ''}
                    {set.weight > 0 ? ` · ${set.weight} ${workout.weightUnit || 'kg'}` : ''}
                    {set.duration ? ` · ${set.duration} min` : ''}
                  </li>
                ))}
              </ul>
            )}
            {workout.notes && (
              <p className="mt-2 text-xs italic text-[var(--color-muted)]">{workout.notes}</p>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function FitnessPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('workouts');
  const [showWorkoutForm, setShowWorkoutForm] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [expandedSessionKey, setExpandedSessionKey] = useState(null);
  const [sessionNotice, setSessionNotice] = useState('');
  const [plannedExerciseEntries, setPlannedExerciseEntries] = useState([]);
  const [recentlyLoggedExercises, setRecentlyLoggedExercises] = useState(() => new Set());
  const [confirmSkipWorkout, setConfirmSkipWorkout] = useState(false);
  const [confirmSkipExercise, setConfirmSkipExercise] = useState(null);
  const [exerciseName, setExerciseName] = useState('Push-up');
  const [sets, setSets] = useState([{ reps: 10, weight: 0 }]);
  const [weightUnit, setWeightUnit] = useState('kg');
  const [duration, setDuration] = useState(30);
  const [notes, setNotes] = useState('');

  const [metricWeight, setMetricWeight] = useState('');
  const [metricNotes, setMetricNotes] = useState('');
  const [metricNotice, setMetricNotice] = useState('');
  const [progressNotice, setProgressNotice] = useState('');
  const [confirmDeleteProgress, setConfirmDeleteProgress] = useState(false);

  const { data: workouts = [], isPending: workoutsPending, error: workoutsError, refetch: refetchWorkouts } = useQuery({
    queryKey: ['fitness', 'workouts', 'active-day'],
    queryFn: ({ signal }) => fitnessApi.getWorkoutHistory(2, { signal }),
  });

  const {
    data: allWorkouts = [],
    isPending: allWorkoutsPending,
    error: allWorkoutsError,
    refetch: refetchAllWorkouts,
  } = useQuery({
    queryKey: ['fitness', 'workouts', 'all'],
    queryFn: ({ signal }) => fitnessApi.getWorkoutHistory(0, { signal }),
    enabled: tab === 'progress',
  });

  const {
    data: skippedDays = [],
    isPending: skippedDaysPending,
    error: skippedDaysError,
    refetch: refetchSkippedDays,
  } = useQuery({
    queryKey: ['fitness', 'skipped-workout-days'],
    queryFn: ({ signal }) => fitnessApi.getSkippedWorkoutDays({ signal }),
    enabled: tab === 'workouts' || tab === 'progress',
  });

  const dailyHistory = useMemo(
    () => buildDailyHistory(allWorkouts, skippedDays),
    [allWorkouts, skippedDays]
  );
  const skippedDaysByDate = useMemo(
    () => new Map(skippedDays.map((status) => [status.dateKey, status])),
    [skippedDays]
  );
  const { data: metrics = [], isPending: metricsPending, error: metricsError, refetch: refetchMetrics } = useQuery({
    queryKey: ['fitness', 'metrics'],
    queryFn: ({ signal }) => fitnessApi.getBodyMetrics(90, { signal }),
  });

  const {
    data: splits = [],
    isPending: splitsPending,
    error: splitsError,
    refetch: refetchSplits,
  } = useQuery({
    queryKey: ['fitness', 'splits'],
    queryFn: ({ signal }) => fitnessApi.getSplits({ signal }),
    enabled: tab === 'workouts',
  });
  const activeSplit = splits.find((split) => split.isActive);
  const todayDateKey = getLocalDateKey(new Date());
  const todayDay = getLocalWeekday();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const activeSplitDay = activeSplit?.days.find((day) => day.day === todayDay);
  const todayWorkoutStatus = skippedDays.find((status) => status.dateKey === todayDateKey);
  const isTodaySkipped = todayWorkoutStatus?.status === 'skipped';
  const skippedExerciseIndices = new Set(
    (todayWorkoutStatus?.skippedExercises || []).map(({ exerciseIndex }) => exerciseIndex)
  );
  const isPlannedTrainingDay = Boolean(activeSplitDay && !activeSplitDay.isRest);
  const loggedExerciseIndices = useMemo(() => {
    const indices = new Set();
    if (!activeSplit || !activeSplitDay) return indices;

    workouts
      .filter((workout) => (
        isSameLocalDay(workout.workoutDate)
        && String(workout.splitId) === String(activeSplit._id)
        && (workout.splitDay
          ? workout.splitDay === activeSplitDay.day
          : workout.splitDayTitle === activeSplitDay.title)
      ))
      .forEach((workout) => {
        const index = Number.isInteger(workout.splitExerciseIndex)
          ? workout.splitExerciseIndex
          : activeSplitDay.exercises.findIndex((exercise) => (
            exercise.name.trim().toLowerCase() === workout.exerciseName.trim().toLowerCase()
          ));
        const plannedExercise = activeSplitDay.exercises[index];
        if (
          plannedExercise
          && plannedExercise.name.trim().toLowerCase() === workout.exerciseName.trim().toLowerCase()
        ) {
          indices.add(index);
        }
      });

    recentlyLoggedExercises.forEach((key) => {
      const [splitId, day, dateKey, index] = key.split(':');
      if (
        splitId === String(activeSplit._id)
        && day === activeSplitDay.day
        && dateKey === todayDateKey
      ) {
        indices.add(Number(index));
      }
    });

    return indices;
  }, [activeSplit, activeSplitDay, workouts, recentlyLoggedExercises, todayDateKey]);
  const isWorkoutComplete = Boolean(
    isPlannedTrainingDay
    && activeSplitDay.exercises.length > 0
    && activeSplitDay.exercises.every((_exercise, index) => loggedExerciseIndices.has(index))
  );

  const { data: settings, isPending: settingsPending, error: settingsError, refetch: refetchSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
    enabled: showWorkoutForm && Boolean(activeSplitDay),
  });

  useEffect(() => {
    if (!activeSplitDay) return;
    setPlannedExerciseEntries(activeSplitDay.exercises.map((exercise) => ({
      weight: '',
      sets: Array.from({ length: exercise.sets }, () => ({
        reps: '',
        plannedMinReps: exercise.minReps,
        plannedMaxReps: exercise.maxReps,
        weight: 0,
      })),
    })));
  }, [activeSplit?._id, activeSplitDay]);

  useEffect(() => {
    if (!settings?.units) return;
    setWeightUnit(settings.units === 'imperial' ? 'lbs' : 'kg');
  }, [settings?.units]);

  const logWorkoutMutation = useMutation({
    mutationFn: (data) => fitnessApi.logWorkout(data),
    onSuccess: (_workout, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] });
      setSessionNotice('Exercise saved. Keep going—every completed set counts.');
      setProgressNotice('');
      if (Number.isInteger(variables.splitExerciseIndex)) {
        const key = `${variables.splitId}:${variables.splitDay}:${todayDateKey}:${variables.splitExerciseIndex}`;
        setRecentlyLoggedExercises((current) => new Set(current).add(key));
      } else {
        setExerciseName('');
        setSets([{ reps: '', weight: 0 }]);
        setNotes('');
      }
    },
  });

  const recordMetricMutation = useMutation({
    mutationFn: (data) => fitnessApi.recordBodyMetric(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness', 'metrics'] });
      setMetricWeight('');
      setMetricNotes('');
      setMetricNotice('Weight saved. Small check-ins add up.');
      setProgressNotice('');
    },
  });

  const skipWorkoutMutation = useMutation({
    mutationFn: (data) => fitnessApi.skipWorkoutDay(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] });
      setProgressNotice('');
      setConfirmSkipWorkout(false);
      setShowWorkoutForm(false);
      setSessionId('');
      setSessionNotice('');
    },
    onError: () => setConfirmSkipWorkout(false),
  });

  const skipWorkoutExerciseMutation = useMutation({
    mutationFn: (data) => fitnessApi.skipWorkoutExercise(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] });
      setProgressNotice('');
      setConfirmSkipExercise(null);
    },
    onError: () => setConfirmSkipExercise(null),
  });

  const deleteProgressMutation = useMutation({
    mutationFn: () => fitnessApi.deleteProgress(),
    onSuccess: () => {
      queryClient.setQueryData(['fitness', 'workouts', 'recent'], []);
      queryClient.setQueryData(['fitness', 'workouts', 'active-day'], []);
      queryClient.setQueryData(['fitness', 'workouts', 'all'], []);
      queryClient.setQueryData(['fitness', 'skipped-workout-days'], []);
      queryClient.setQueryData(['fitness', 'metrics'], []);
      queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] });
      queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] });
      queryClient.invalidateQueries({ queryKey: ['fitness', 'metrics'] });
      setRecentlyLoggedExercises(new Set());
      setExpandedSessionKey(null);
      setSessionId('');
      setSessionNotice('');
      setShowWorkoutForm(false);
      setConfirmDeleteProgress(false);
      setProgressNotice('Your workout history, skipped records, and body-weight entries were cleared. Training plans and earned XP remain.');
    },
    onError: () => setConfirmDeleteProgress(false),
  });

  const handleSetChange = (index, field, value) => {
    setSets((current) => current.map((set, setIndex) => (
      setIndex === index ? { ...set, [field]: value } : set
    )));
  };

  const handlePlannedSetChange = (exerciseIndex, setIndex, field, value) => {
    setPlannedExerciseEntries((current) => current.map((entry, index) => (
      index === exerciseIndex
        ? {
          ...entry,
          sets: entry.sets.map((set, currentSetIndex) => (
            currentSetIndex === setIndex ? { ...set, [field]: value } : set
          )),
        }
        : entry
    )));
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Fitness</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Train with intention. Track your progress, one session at a time.</p>
        </div>
        {tab === 'workouts' && !isWorkoutComplete && (
          <Button
            disabled={splitsPending || Boolean(activeSplit && (
              workoutsPending
              || workoutsError
              || skippedDaysPending
              || skippedDaysError
              || !isPlannedTrainingDay
              || isTodaySkipped
              || !activeSplitDay?.exercises.length
            ))}
            onClick={() => {
              if (!activeSplit) {
                setShowWorkoutForm(false);
                setSessionId('');
                setSessionNotice('');
                setTab('splits');
                return;
              }
              if (!sessionId) {
                setSessionId(createSessionId());
                setDuration(30);
              }
              setSessionNotice('');
              setShowWorkoutForm(true);
              if (isPlannedTrainingDay) {
                setPlannedExerciseEntries(activeSplitDay.exercises.map((exercise) => ({
                  weight: '',
                  sets: Array.from({ length: exercise.sets }, () => ({
                    reps: '',
                    plannedMinReps: exercise.minReps,
                    plannedMaxReps: exercise.maxReps,
                    weight: 0,
                  })),
                })));
              } else {
                setExerciseName('Push-up');
                setSets([{ reps: 10, weight: 0 }]);
              }
            }}
            variant="primary"
          >
            {!activeSplit
              ? 'Choose a training plan'
              : isTodaySkipped
              ? 'Workout skipped today'
              : sessionId
                ? 'Continue workout'
                : activeSplit && !isPlannedTrainingDay
                  ? 'Recovery day'
                  : 'Start today’s workout'}
          </Button>
        )}
      </header>

      {tab === 'workouts' && workoutsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(workoutsError, 'Could not check today’s logged exercises. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchWorkouts()}>Try again</button>
        </p>
      )}
      {(tab === 'workouts' || tab === 'progress') && skippedDaysError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(skippedDaysError, 'Could not load your workout-day status. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchSkippedDays()}>Try again</button>
        </p>
      )}
      {tab === 'workouts' && skipWorkoutMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(skipWorkoutMutation.error, 'Could not skip today’s workout. Please try again.')}
        </p>
      )}
      {tab === 'workouts' && skipWorkoutExerciseMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(skipWorkoutExerciseMutation.error, 'Could not skip this exercise. Please try again.')}
        </p>
      )}
      {tab === 'metrics' && metricsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(metricsError, 'Could not load your body metrics. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchMetrics()}>Try again</button>
        </p>
      )}
      {tab === 'workouts' && splitsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(splitsError, 'Could not load your training plan. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchSplits()}>Try again</button>
        </p>
      )}
      {tab === 'workouts' && logWorkoutMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(logWorkoutMutation.error, 'Could not save this exercise. Check your entries and try again.')}
        </p>
      )}
      {tab === 'metrics' && recordMetricMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(recordMetricMutation.error, 'Could not save your body measurement. Please try again.')}
        </p>
      )}
      {tab === 'progress' && allWorkoutsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(allWorkoutsError, 'Could not load your progress history. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchAllWorkouts()}>Try again</button>
        </p>
      )}
      {tab === 'progress' && deleteProgressMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(deleteProgressMutation.error, 'Could not delete your progress. Please try again.')}
        </p>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-line)] pb-2">
        {['workouts', 'splits', 'metrics', 'progress'].map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              if (t !== 'workouts') setShowWorkoutForm(false);
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              tab === t
                ? 'bg-[var(--color-accent)] text-black'
                : 'text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-surface-2)]'
            }`}
          >
            {t === 'workouts'
              ? 'Today’s Workout'
              : t === 'splits'
                ? 'Training Plans'
                : t === 'metrics'
                  ? 'Body Metrics'
                  : t === 'progress'
                    ? 'Your Progress'
                    : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Workouts Tab */}
      {tab === 'workouts' && (
        <div className="space-y-4">
          {splitsPending ? (
            <p className="text-sm text-[var(--color-muted)]">Checking today’s training plan...</p>
          ) : activeSplit && activeSplitDay ? (
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">{activeSplit.name}</p>
                </div>
                {isPlannedTrainingDay && !isTodaySkipped && !isWorkoutComplete && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={skippedDaysPending || Boolean(skippedDaysError) || skipWorkoutMutation.isPending}
                    onClick={() => setConfirmSkipWorkout(true)}
                  >
                    {skipWorkoutMutation.isPending ? 'Skipping...' : 'Skip today’s workout'}
                  </Button>
                )}
              </div>
              {activeSplitDay.isRest ? (
                <p className="text-sm text-[var(--color-muted)]">Recovery day. Give your body time to rest and recharge.</p>
              ) : isTodaySkipped ? (
                <p className="text-sm text-[var(--color-muted)]">Today’s workout is marked as skipped. You can pick up your plan tomorrow.</p>
              ) : isWorkoutComplete ? (
                <p role="status" className="text-sm text-[var(--color-success)]">
                  Session complete! You logged every planned exercise. Great work—your progress is saved.
                </p>
              ) : activeSplitDay.exercises.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">No exercises are planned for today. Update your training plan to add some.</p>
              ) : null}
            </Card>
          ) : !activeSplit && !splitsError ? (
            <p className="text-sm text-[var(--color-muted)]">
              Choose or create a training plan before starting your first workout.
            </p>
          ) : null}

          {showWorkoutForm && (
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-medium text-white">
                    {isPlannedTrainingDay ? 'Today’s training plan' : 'Log a workout'}
                  </h3>
                  <p className="text-xs text-[var(--color-muted)]">
                    {isPlannedTrainingDay
                      ? 'Enter your reps and weight for each exercise. Skip one if needed—your completed work stays together in this session.'
                      : 'Add exercises as you go. They’ll stay together in this workout session.'}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--color-accent)]/10 px-2.5 py-1 text-xs text-[var(--color-accent)]">
                  Session in progress
                </span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (isPlannedTrainingDay) return;
                  logWorkoutMutation.mutate({
                    sessionId,
                    exerciseName,
                    sets: sets.map((set) => ({
                      ...set,
                      reps: Number(set.reps),
                      weight: Number(set.weight),
                    })),
                    duration: Number(duration),
                    notes,
                  });
                }}
                className="space-y-4"
              >
                {sessionNotice && (
                  <p role="status" className="text-sm text-[var(--color-success)]">{sessionNotice}</p>
                )}
                {splitsPending && (
                  <p className="text-sm text-[var(--color-muted)]">Checking for your active training plan...</p>
                )}
                {splitsError && (
                  <p role="alert" className="text-sm text-[var(--color-danger)]">
                    Your active plan could not be loaded. You can still log a workout manually.
                    <button type="button" className="ml-2 underline" onClick={() => refetchSplits()}>Try again</button>
                  </p>
                )}
                {settingsError && activeSplitDay && (
                  <p role="alert" className="text-sm text-[var(--color-danger)]">
                    {getApiErrorMessage(settingsError, 'Could not load your weight preferences. Please try again.')}
                    <button type="button" className="ml-2 underline" onClick={() => refetchSettings()}>Try again</button>
                  </p>
                )}
                {settingsPending && activeSplitDay && (
                  <p className="text-sm text-[var(--color-muted)]">Loading your weight preferences...</p>
                )}
                {activeSplit && (
                  <div className="space-y-3 rounded-lg border border-[var(--color-line)] p-3">
                    <p className="text-sm text-white">Plan: {activeSplit.name}</p>
                    {isPlannedTrainingDay && activeSplitDay.exercises.length === 0 && (
                      <p className="text-sm text-[var(--color-muted)]">
                        No exercises are listed for today. Update your plan or skip today’s workout.
                      </p>
                    )}
                  </div>
                )}
                {isPlannedTrainingDay ? (
                  <>
                    <div className="max-w-xs">
                      <Input
                        as="select"
                        label="Weight unit"
                        value={weightUnit}
                        onChange={(event) => setWeightUnit(event.target.value)}
                        disabled={settingsPending}
                      >
                        <option value="kg">Kilograms (kg)</option>
                        <option value="lbs">Pounds (lbs)</option>
                      </Input>
                    </div>
                    <div className="space-y-3">
                      {activeSplitDay.exercises.map((exercise, exerciseIndex) => {
                        const entry = plannedExerciseEntries[exerciseIndex];
                        const alreadyLogged = loggedExerciseIndices.has(exerciseIndex);
                        const exerciseSkipped = skippedExerciseIndices.has(exerciseIndex);
                        const canLog = Boolean(
                          entry
                          && entry.weight !== ''
                          && Number.isFinite(Number(entry.weight))
                          && entry.sets.every((set) => set.reps !== '' && Number(set.reps) >= 1)
                        );

                        return (
                          <Card key={`${exercise.name}-${exerciseIndex}`} className="space-y-3 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h4 className="font-medium text-white">{exercise.name}</h4>
                                <p className="text-xs text-[var(--color-muted)]">
                                  {exercise.sets} sets · target {exercise.minReps}-{exercise.maxReps} reps
                                </p>
                                {exercise.description && (
                                  <p className="mt-1 text-xs text-[var(--color-muted)]">{exercise.description}</p>
                                )}
                              </div>
                              {(alreadyLogged || exerciseSkipped) && (
                                <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-xs text-[var(--color-muted)]">
                                  {alreadyLogged ? 'Logged' : 'Skipped'}
                                </span>
                              )}
                            </div>
                            {!alreadyLogged && !exerciseSkipped && entry && (
                              <>
                                <Input
                                  label={`Weight for this exercise (${weightUnit})`}
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={entry.weight}
                                  onChange={(event) => setPlannedExerciseEntries((current) => current.map((item, index) => (
                                    index === exerciseIndex ? { ...item, weight: event.target.value } : item
                                  )))}
                                  required
                                />
                                <div className="space-y-2">
                                  {entry.sets.map((set, setIndex) => (
                                    <div key={setIndex} className="flex flex-wrap items-center gap-2">
                                      <span className="w-14 text-xs text-[var(--color-muted)]">Set {setIndex + 1}</span>
                                      <span className="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-sm text-[var(--color-muted)]">
                                        {set.plannedMinReps}-{set.plannedMaxReps} reps
                                      </span>
                                      <input
                                        type="number"
                                        min="1"
                                        placeholder="Reps completed"
                                        aria-label={`${exercise.name}, set ${setIndex + 1}, reps completed`}
                                        value={set.reps}
                                        onChange={(event) => handlePlannedSetChange(
                                          exerciseIndex,
                                          setIndex,
                                          'reps',
                                          event.target.value
                                        )}
                                        required
                                        className="w-32 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-1.5 text-sm text-white"
                                      />
                                    </div>
                                  ))}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    variant="primary"
                                    disabled={
                                      !canLog
                                      || logWorkoutMutation.isPending
                                      || settingsPending
                                      || workoutsPending
                                      || skipWorkoutExerciseMutation.isPending
                                      || Boolean(workoutsError)
                                    }
                                    onClick={() => logWorkoutMutation.mutate({
                                      sessionId,
                                      exerciseName: exercise.name,
                                      splitId: activeSplit._id,
                                      splitDay: activeSplitDay.day,
                                      splitDayTitle: activeSplitDay.title,
                                      splitExerciseIndex: exerciseIndex,
                                      timeZone,
                                      weightUnit,
                                      sets: entry.sets.map((set) => ({
                                        ...set,
                                        reps: Number(set.reps),
                                        weight: Number(entry.weight),
                                      })),
                                      duration: Number(duration),
                                      notes,
                                    })}
                                  >
                                    {logWorkoutMutation.isPending ? 'Saving...' : 'Save exercise'}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={
                                      skipWorkoutExerciseMutation.isPending
                                      || logWorkoutMutation.isPending
                                    }
                                    onClick={() => setConfirmSkipExercise({ exercise, exerciseIndex })}
                                  >
                                    Skip exercise
                                  </Button>
                                </div>
                              </>
                            )}
                          </Card>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <Input
                      label="Exercise"
                      value={exerciseName}
                      onChange={(e) => setExerciseName(e.target.value)}
                      required
                    />
                    <div className="space-y-2">
                      <label className="block text-xs uppercase tracking-wider text-[var(--color-muted)]">Sets</label>
                      {sets.map((set, idx) => (
                        <div key={idx} className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[var(--color-muted)]">Set {idx + 1}</span>
                          <input
                            type="number"
                            min="1"
                            placeholder="Reps completed"
                            aria-label={`Set ${idx + 1} reps completed`}
                            value={set.reps}
                            onChange={(event) => handleSetChange(idx, 'reps', event.target.value)}
                            required
                            className="w-28 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-1.5 text-sm text-white"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            placeholder="Weight (kg)"
                            aria-label={`Set ${idx + 1} weight in kilograms`}
                            value={set.weight}
                            onChange={(event) => handleSetChange(idx, 'weight', event.target.value)}
                            className="w-28 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-1.5 text-sm text-white"
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <Input
                  label="Workout duration (minutes)"
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
                <Input
                  label="Notes (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="How did your workout feel?"
                />
                <div className="flex gap-2">
                  {!isPlannedTrainingDay && (
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={logWorkoutMutation.isPending || !sessionId || splitsPending}
                    >
                      {splitsPending ? 'Checking your plan...' : logWorkoutMutation.isPending ? 'Saving...' : 'Save workout'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={logWorkoutMutation.isPending || skipWorkoutExerciseMutation.isPending}
                    onClick={() => {
                      setShowWorkoutForm(false);
                      setSessionId('');
                      setSessionNotice('');
                    }}
                  >
                    Finish workout
                  </Button>
                </div>
              </form>
            </Card>
          )}

        </div>
      )}

      {tab === 'splits' && <WorkoutSplitsView />}

      {/* Metrics Tab */}
      {tab === 'metrics' && (
        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="font-medium mb-3">Track your body weight</h3>
            {metricNotice && (
              <p role="status" className="mb-3 text-sm text-[var(--color-success)]">{metricNotice}</p>
            )}
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!metricWeight) return;
              setMetricNotice('');
              recordMetricMutation.mutate({ weight: Number(metricWeight), notes: metricNotes });
            }} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="number"
                step="0.1"
                placeholder="Weight (kg)"
                value={metricWeight}
                onChange={(e) => setMetricWeight(e.target.value)}
                className="bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white placeholder-[var(--color-faint)]"
                required
              />
              <input
                type="text"
                placeholder="Notes (optional)"
                value={metricNotes}
                onChange={(e) => setMetricNotes(e.target.value)}
                className="bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white placeholder-[var(--color-faint)]"
              />
              <Button type="submit" variant="primary" disabled={recordMetricMutation.isPending || !metricWeight}>
                {recordMetricMutation.isPending ? 'Saving...' : 'Save measurement'}
              </Button>
            </form>
          </Card>

          {metricsPending ? (
            <p className="text-center py-8 text-[var(--color-muted)]">Loading your body measurements...</p>
          ) : metricsError ? null : metrics.length === 0 ? (
            <EmptyState icon="⚖️" title="No weight entries yet" description="Log your weight to see how it changes over time." />
          ) : (
            <div className="space-y-2">
              {metrics.map((m) => (
                <Card key={m._id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-white text-lg">{m.weight} kg</p>
                    <p className="text-xs text-[var(--color-muted)]">{new Date(m.date).toLocaleDateString()}</p>
                  </div>
                  {m.notes && <p className="text-sm text-[var(--color-muted)] italic">"{m.notes}"</p>}
                </Card>
              ))}
            </div>
          )}

        </div>
      )}

      {tab === 'progress' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-white">Your workout history</h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Every session, every skipped exercise, and every day of progress—organized by date.
              </p>
            </div>
            <Button
              type="button"
              variant="danger"
              disabled={deleteProgressMutation.isPending}
              onClick={() => setConfirmDeleteProgress(true)}
            >
              Delete progress
            </Button>
          </div>
          {progressNotice && (
            <p role="status" className="text-sm text-[var(--color-success)]">{progressNotice}</p>
          )}
          {allWorkoutsPending || skippedDaysPending ? (
            <p className="py-8 text-center text-sm text-[var(--color-muted)]">Loading your progress...</p>
          ) : allWorkoutsError || skippedDaysError ? null : (
            dailyHistory.length === 0 ? (
              <EmptyState
                icon="🏋️"
                title="Your progress starts here"
                description="Log your first workout to begin building your history. Every session counts."
              />
            ) : <div className="space-y-3">
              {dailyHistory.map(({ date, dateKey, sessions }) => {
                const skippedStatus = skippedDaysByDate.get(dateKey);
                const skippedExercises = skippedStatus?.skippedExercises || [];
                const isSkipped = skippedStatus?.status === 'skipped';
                const dayStatus = isSkipped
                  ? 'Skipped'
                  : skippedExercises.length
                    ? 'Partially complete'
                    : sessions.length
                      ? 'Logged'
                      : 'Unlogged';

                return (
                  <Card key={dateKey} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-white">
                          {date.toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </h3>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs ${
                        dayStatus === 'Logged'
                          ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]'
                          : dayStatus === 'Skipped' || dayStatus === 'Partially complete'
                            ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                            : 'bg-[var(--color-surface-2)] text-[var(--color-muted)]'
                      }`}>
                        {dayStatus}
                      </span>
                    </div>
                    {sessions.length > 0 && (
                      <div className="space-y-3">
                        {sessions.map((session, index) => {
                          const workoutFocus = [...new Set(
                            session.workouts.map((workout) => workout.splitDayTitle).filter(Boolean)
                          )].join(' · ') || 'General workout';
                          const isExpanded = expandedSessionKey === session.key;
                          return (
                            <div key={session.key} className="space-y-3 border-t border-[var(--color-line)] pt-3">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <h4 className="font-medium text-white">{workoutFocus}</h4>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  aria-expanded={isExpanded}
                                  onClick={() => setExpandedSessionKey(isExpanded ? null : session.key)}
                                >
                                  {isExpanded ? 'Hide details' : 'See full workout'}
                                </Button>
                              </div>
                              {isExpanded && (
                                <WorkoutSessionCard session={session} index={index} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {skippedExercises.length > 0 && (
                      <p className="text-sm text-[var(--color-muted)]">
                        Skipped exercises: {skippedExercises.map(({ name }) => name).join(', ')}.
                      </p>
                    )}
                    {!sessions.length && (
                      <p className="text-sm text-[var(--color-muted)]">
                        {isSkipped
                          ? `You skipped ${skippedStatus.splitName} for this day.`
                          : skippedExercises.length
                            ? 'No other exercises were logged for this day.'
                            : 'No workout recorded for this day.'}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        isOpen={confirmSkipWorkout}
        title="Skip today’s workout?"
        message={`This will mark today as skipped on ${activeSplit?.name || 'your training plan'}${showWorkoutForm ? ' and discard any unsaved entries.' : '.'}`}
        confirmText="Skip workout"
        onConfirm={() => skipWorkoutMutation.mutate({
          dateKey: todayDateKey,
          timeZone,
          splitId: activeSplit?._id,
        })}
        onCancel={() => setConfirmSkipWorkout(false)}
        loading={skipWorkoutMutation.isPending}
      />
      <ConfirmModal
        isOpen={Boolean(confirmSkipExercise)}
        title="Skip this exercise?"
        message={`${confirmSkipExercise?.exercise.name || 'This exercise'} will be marked as skipped for today. You can continue with the rest of your plan.`}
        confirmText="Skip exercise"
        onConfirm={() => skipWorkoutExerciseMutation.mutate({
          dateKey: todayDateKey,
          timeZone,
          splitId: activeSplit?._id,
          exerciseIndex: confirmSkipExercise?.exerciseIndex,
          exerciseName: confirmSkipExercise?.exercise.name,
        })}
        onCancel={() => setConfirmSkipExercise(null)}
        loading={skipWorkoutExerciseMutation.isPending}
      />
      <ConfirmModal
        isOpen={confirmDeleteProgress}
        title="Delete your Fitness progress?"
        message="This permanently deletes all workout logs, skipped-day and skipped-exercise records, and body-weight entries. Your training plans and earned XP will remain."
        confirmText="Delete progress"
        onConfirm={() => deleteProgressMutation.mutate()}
        onCancel={() => setConfirmDeleteProgress(false)}
        loading={deleteProgressMutation.isPending}
      />

    </div>
  );
}