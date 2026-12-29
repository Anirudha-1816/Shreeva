import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fitnessApi, settingsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { useAuth } from '../auth/AuthContext';
import BodyMetricsView from './BodyMetricsView';
import ExercisesView from './ExercisesView';
import WorkoutSessionsView from './WorkoutSessionsView';
import WorkoutSplitsView from './WorkoutSplitsView';
import WorkoutHistoryView from './WorkoutHistoryView';
import WorkoutTodaySummary from './WorkoutTodaySummary';
import { clearWorkoutSessionDrafts } from './workoutSessionDraftStore';
import { hasCompletedWorkoutToday } from './workoutDayStatus';

const getLocalDateKey = (dateValue) => {
  const date = new Date(dateValue);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getLocalWeekday = (dateValue = new Date()) => (
  ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][dateValue.getDay()]
);

export default function FitnessPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const ownerId = user?._id || user?.id;
  const [tab, setTab] = useState('workouts');
  const [pendingExerciseId, setPendingExerciseId] = useState('');
  const [bodyMetricsGeneration, setBodyMetricsGeneration] = useState(0);
  const [progressNotice, setProgressNotice] = useState('');
  const [confirmDeleteProgress, setConfirmDeleteProgress] = useState(false);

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
    data: savedSessions = [],
    isPending: savedSessionsPending,
    error: savedSessionsError,
    refetch: refetchSavedSessions,
  } = useQuery({
    queryKey: ['fitness', 'sessions', 'history', 0],
    queryFn: ({ signal }) => fitnessApi.getWorkoutSessions(0, { signal }),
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
  const completedWorkoutToday = hasCompletedWorkoutToday({
    sessions: savedSessions,
    legacyWorkouts: allWorkouts,
    timeZone,
  });

  const { data: settings, error: settingsError, refetch: refetchSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
    enabled: tab === 'workouts'
      || tab === 'metrics'
      || tab === 'progress'
      || tab === 'exercises',
  });
  const weightUnit = settings?.units === 'imperial' ? 'lbs' : 'kg';

  const deleteProgressMutation = useMutation({
    mutationFn: () => fitnessApi.deleteProgress(),
    onSuccess: async () => {
      queryClient.setQueryData(['fitness', 'workouts', 'all'], []);
      queryClient.setQueryData(['fitness', 'skipped-workout-days'], []);
      queryClient.setQueryData(['fitness', 'sessions', 'active'], null);
      queryClient.setQueryData(['fitness', 'metrics', 36500], []);
      queryClient.setQueryData(['fitness', 'metric-photos'], []);
      queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] });
      queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
      queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] });
      queryClient.invalidateQueries({ queryKey: ['fitness', 'metrics'] });
      setBodyMetricsGeneration((generation) => generation + 1);
      setConfirmDeleteProgress(false);
      setProgressNotice('Your workout history, skipped records, and body-weight entries were cleared. Training plans and earned XP remain.');
      try {
        await clearWorkoutSessionDrafts(ownerId);
      } catch (error) {
        setProgressNotice(
          `Progress was deleted from the server, but this device’s workout drafts could not be cleared: ${error.message}`
        );
      }
    },
    onError: () => setConfirmDeleteProgress(false),
  });

  const skipPlannedExercise = async (exercise) => {
    if (!activeSplit || !exercise || !Number.isInteger(exercise.planExerciseIndex)) return;
    await fitnessApi.skipWorkoutExercise({
      dateKey: todayDateKey,
      timeZone,
      splitId: activeSplit._id,
      exerciseIndex: exercise.planExerciseIndex,
      exerciseName: exercise.exerciseName,
    });
    await queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Fitness</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Train with intention. Track your progress, one session at a time.</p>
        </div>
      </header>

      {(tab === 'workouts' || tab === 'progress') && skippedDaysError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(skippedDaysError, 'Could not load your workout-day status. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchSkippedDays()}>Try again</button>
        </p>
      )}
      {tab === 'workouts' && splitsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(splitsError, 'Could not load your training plan. Please try again.')}
          <button className="ml-2 underline" onClick={() => refetchSplits()}>Try again</button>
        </p>
      )}
      {tab === 'workouts' && settingsError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(settingsError, 'Could not load your weight preferences. Using kilograms for now.')}
          <button className="ml-2 underline" onClick={() => refetchSettings()}>Try again</button>
        </p>
      )}
      {tab === 'progress' && (allWorkoutsError || savedSessionsError || skippedDaysError) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(
            allWorkoutsError || savedSessionsError || skippedDaysError,
            'Could not load your progress history. Please try again.'
          )}
          <button
            className="ml-2 underline"
            onClick={() => {
              void refetchAllWorkouts();
              void refetchSavedSessions();
              void refetchSkippedDays();
            }}
          >
            Try again
          </button>
        </p>
      )}
      {tab === 'progress' && deleteProgressMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(deleteProgressMutation.error, 'Could not delete your progress. Please try again.')}
        </p>
      )}

      {/* Tabs */}
      <div role="tablist" aria-label="Fitness views" className="flex flex-nowrap gap-1 overflow-x-auto border-b border-[var(--color-line)]">
        {['workouts', 'splits', 'progress', 'exercises', 'metrics'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
            }}
            role="tab"
            aria-selected={tab === t}
            className={`shrink-0 whitespace-nowrap rounded-t-[var(--radius-control)] px-3 py-2 text-sm transition-colors ${
              tab === t
                ? 'border-b-2 border-[var(--color-text)] text-[var(--color-text)]'
                : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]'
            }`}
          >
            {t === 'workouts'
              ? 'Today'
              : t === 'splits'
                ? 'Plans'
                : t === 'progress'
                  ? 'History'
                  : t === 'metrics'
                    ? 'Body'
                    : 'Exercises'}
          </button>
        ))}
      </div>

      {/* Workouts Tab */}
      {tab === 'workouts' && (
        <>
          <WorkoutTodaySummary units={settings?.units || 'metric'} />
          {splitsPending ? (
            <p className="text-sm text-[var(--color-muted)]">Checking today’s training plan...</p>
          ) : activeSplit && activeSplitDay?.isRest ? (
            <Card className="p-4">
              <p className="text-sm text-[var(--color-muted)]">
                Recovery day on {activeSplit.name}.
              </p>
            </Card>
          ) : null}
          {settingsError && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(settingsError, 'Could not load your weight preferences. Using kilograms for now.')}
              <button type="button" className="ml-2 underline" onClick={() => refetchSettings()}>Try again</button>
            </p>
          )}
          {skippedDaysPending ? (
            <p className="text-sm text-[var(--color-muted)]">Checking today’s workout status...</p>
          ) : (
            <WorkoutSessionsView
              active
              activeSplit={activeSplit}
              activeSplitDay={activeSplitDay}
              isTodaySkipped={isTodaySkipped}
              timeZone={timeZone}
              weightUnit={weightUnit}
              pendingExerciseId={pendingExerciseId}
              onPendingExerciseConsumed={() => setPendingExerciseId('')}
              onSkipExercise={skipPlannedExercise}
              onWorkoutChanged={async () => {
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: ['fitness', 'workouts'] }),
                  queryClient.invalidateQueries({ queryKey: ['fitness', 'skipped-workout-days'] }),
                ]);
              }}
            />
          )}
        </>
      )}
      {tab === 'splits' && <WorkoutSplitsView />}
      {tab === 'exercises' && (
        <ExercisesView
          units={settings?.units || 'metric'}
          onAddToWorkout={(exerciseId) => {
            setPendingExerciseId(exerciseId);
            setTab('workouts');
          }}
        />
      )}

      <div hidden={tab !== 'metrics'}>
        <BodyMetricsView
          key={bodyMetricsGeneration}
          active={tab === 'metrics'}
          units={settings?.units || 'metric'}
        />
      </div>

      {tab === 'progress' && (
        <div className="space-y-4">
          {progressNotice && (
            <p role="status" className="text-sm text-[var(--color-success)]">{progressNotice}</p>
          )}
          {allWorkoutsPending || savedSessionsPending || skippedDaysPending ? (
            <p className="py-8 text-center text-sm text-[var(--color-muted)]">Loading your progress...</p>
          ) : !allWorkoutsError && !savedSessionsError && !skippedDaysError ? (
            <WorkoutHistoryView
              workouts={allWorkouts}
              sessions={savedSessions}
              skippedDays={skippedDays}
              weightUnit={weightUnit}
              isTodayCompleted={completedWorkoutToday}
              onDeleteProgress={() => setConfirmDeleteProgress(true)}
              onRepeatStarted={() => setTab('workouts')}
            />
          ) : null}
        </div>
      )}

      <ConfirmModal
        isOpen={confirmDeleteProgress}
        title="Delete your Fitness progress?"
        message="This permanently deletes all workout logs, skipped-day and skipped-exercise records, and body-weight entries. Your training plans and earned XP will remain."
        confirmText="Delete progress"
        loadingText="Deleting..."
        onConfirm={() => deleteProgressMutation.mutate()}
        onCancel={() => setConfirmDeleteProgress(false)}
        loading={deleteProgressMutation.isPending}
      />

    </div>
  );
}