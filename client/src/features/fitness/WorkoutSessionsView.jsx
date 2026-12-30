import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../../Components/Button';
import { Card } from '../../Components/Card';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { Input } from '../../Components/Input';
import { useDialogFocus } from '../../Components/useDialogFocus';
import { HoldButton } from '../../motion/HoldButton';
import { ProgressButton } from '../../motion/ProgressButton';
import {
  deleteWorkoutSessionDraft,
  getWorkoutSessionDrafts,
  saveWorkoutSessionDraft,
} from './workoutSessionDraftStore';
import { hasCompletedWorkoutToday } from './workoutDayStatus';
import { getRestSecondsRemaining } from './restTimer';
import WorkoutExerciseCard from './WorkoutExerciseCard';
import ExercisePicker from './ExercisePicker';
import {
  applyProgressionSuggestion,
  collectExerciseHistory,
  getExerciseProgression,
  getImprovedExerciseNames,
} from './progression';
import {
  getExercisePreferenceKey,
  loadProgressionPreferences,
  saveProgressionPreferences,
} from './progressionPreferences';

const LBS_PER_KG = 2.20462;

const getDefaultWeightStep = (equipment, weightUnit) => {
  if (weightUnit === 'lbs') return 5;
  if (equipment === 'barbell') return 2.5;
  if (equipment === 'dumbbell') return 2;
  return 5;
};

const convertWeightStep = (step, fromUnit, toUnit) => {
  if (!Number.isFinite(step) || step <= 0 || fromUnit === toUnit) return step;
  return fromUnit === 'lbs' ? step / LBS_PER_KG : step * LBS_PER_KG;
};

const createSessionId = () => (
  globalThis.crypto?.randomUUID?.()
  || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  })
);

const resolveTrackingType = (exercise) => (
  exercise?.trackingType || (exercise?.muscleGroup === 'cardio' ? 'distance' : 'reps')
);

const createBlankSet = (trackingType, target = {}) => ({
  completed: false,
  ...(trackingType === 'reps' && target.minReps !== undefined
    ? { targetMinReps: target.minReps, targetMaxReps: target.maxReps }
    : {}),
});

const buildLocalSession = ({
  sessionId,
  mode,
  activeSplit,
  activeSplitDay,
  exercises,
  weightUnit,
  timeZone,
}) => {
  const startedAt = new Date().toISOString();
  const sessionExercises = mode === 'plan'
    ? activeSplitDay.exercises.map((plannedExercise, planExerciseIndex) => {
      const libraryExercise = exercises.find(
        (exercise) => exercise.name.toLowerCase() === plannedExercise.name.toLowerCase()
      );
      const trackingType = resolveTrackingType(libraryExercise);
      return {
        ...(libraryExercise?.customExerciseId
          ? { customExerciseId: libraryExercise.customExerciseId }
          : libraryExercise?._id ? { exerciseId: libraryExercise._id } : {}),
        planExerciseIndex,
        exerciseName: plannedExercise.name,
        trackingType,
        notes: '',
        sets: Array.from(
          { length: plannedExercise.sets },
          () => createBlankSet(trackingType, plannedExercise)
        ),
      };
    })
    : [];
  const planSnapshot = mode === 'plan'
    ? {
      name: activeSplit.name,
      day: activeSplitDay.day,
      dayTitle: activeSplitDay.title || '',
      exercises: sessionExercises,
    }
    : undefined;

  return {
    recordType: 'session',
    sessionId,
    status: 'in_progress',
    mode,
    revision: 0,
    startedAt,
    timeZone,
    weightUnit,
    ...(mode === 'plan'
      ? {
        splitId: activeSplit._id,
        splitDay: activeSplitDay.day,
        splitDayTitle: activeSplitDay.title,
        planNameSnapshot: activeSplit.name,
        planSnapshot,
      }
      : {}),
    sessionExercises,
    notes: '',
  };
};

const makeRepeatDraft = (previousSession, sessionId, weightUnit, timeZone) => {
  const sessionExercises = (previousSession.sessionExercises || []).map((exercise) => ({
    ...(exercise.exerciseId ? { exerciseId: exercise.exerciseId } : {}),
    ...(exercise.customExerciseId ? { customExerciseId: exercise.customExerciseId } : {}),
    ...(exercise.planExerciseIndex !== undefined
      ? { planExerciseIndex: exercise.planExerciseIndex }
      : {}),
    exerciseName: exercise.exerciseName,
    trackingType: exercise.trackingType || 'reps',
    notes: exercise.notes || '',
    sets: (exercise.sets || []).map((set) => ({ ...set, completed: false })),
  }));
  const repeatedExercises = sessionExercises.length
    ? sessionExercises
    : (previousSession.legacyWorkouts || []).map((workout, planExerciseIndex) => ({
      ...(workout.exerciseId ? { exerciseId: workout.exerciseId } : {}),
      ...(workout.customExerciseId ? { customExerciseId: workout.customExerciseId } : {}),
      planExerciseIndex,
      exerciseName: workout.exerciseName,
      trackingType: workout.trackingType || 'reps',
      notes: workout.notes || '',
      sets: (workout.sets || []).map((set) => ({
        completed: false,
        ...(set.reps !== undefined ? { reps: set.reps } : {}),
        ...(set.weight !== undefined
          ? {
            weightKg: workout.weightUnit === 'lbs'
              ? set.weight / LBS_PER_KG
              : set.weight,
          }
          : {}),
        ...(set.durationSeconds !== undefined
          ? { durationSeconds: set.durationSeconds }
          : set.duration !== undefined ? { durationSeconds: Math.round(set.duration * 60) } : {}),
        ...(set.distanceMeters !== undefined ? { distanceMeters: set.distanceMeters } : {}),
        ...(set.plannedMinReps !== undefined ? { targetMinReps: set.plannedMinReps } : {}),
        ...(set.plannedMaxReps !== undefined ? { targetMaxReps: set.plannedMaxReps } : {}),
        ...(set.notes ? { notes: set.notes } : {}),
      })),
    }));
  return {
    recordType: 'session',
    sessionId,
    status: 'in_progress',
    mode: 'repeat_last',
    revision: 0,
    startedAt: new Date().toISOString(),
    timeZone,
    weightUnit,
    ...(previousSession.splitId ? { splitId: previousSession.splitId } : {}),
    ...(previousSession.splitDay ? { splitDay: previousSession.splitDay } : {}),
    ...(previousSession.splitDayTitle ? { splitDayTitle: previousSession.splitDayTitle } : {}),
    ...(previousSession.planNameSnapshot
      ? { planNameSnapshot: previousSession.planNameSnapshot }
      : {}),
    ...(previousSession.planSnapshot ? { planSnapshot: previousSession.planSnapshot } : {}),
    sessionExercises: repeatedExercises,
    notes: '',
  };
};

const toUpdateExercise = (exercise) => ({
  ...(exercise.exerciseId ? { exerciseId: exercise.exerciseId } : {}),
  ...(exercise.customExerciseId ? { customExerciseId: exercise.customExerciseId } : {}),
  ...(exercise.planExerciseIndex !== undefined
    ? { planExerciseIndex: exercise.planExerciseIndex }
    : {}),
  sets: (exercise.sets || []).map((set) => ({
    completed: Boolean(set.completed),
    ...(set.reps !== undefined ? { reps: Number(set.reps) } : {}),
    ...(set.weightKg !== undefined ? { weightKg: Number(set.weightKg) } : {}),
    ...(set.durationSeconds !== undefined ? { durationSeconds: Number(set.durationSeconds) } : {}),
    ...(set.distanceMeters !== undefined ? { distanceMeters: Number(set.distanceMeters) } : {}),
    ...(set.targetMinReps !== undefined ? { targetMinReps: set.targetMinReps } : {}),
    ...(set.targetMaxReps !== undefined ? { targetMaxReps: set.targetMaxReps } : {}),
    ...(set.notes ? { notes: set.notes } : {}),
  })),
  ...(exercise.notes ? { notes: exercise.notes } : {}),
});

const getRequiredSetValue = (set, trackingType) => {
  if (trackingType === 'duration') return set.durationSeconds;
  if (trackingType === 'distance') return set.distanceMeters;
  return set.reps;
};

const countCompletedSets = (session) => (
  (session?.sessionExercises || []).reduce(
    (total, exercise) => total + (exercise.sets || []).filter((set) => set.completed).length,
    0
  )
);

const countIncompleteSets = (session) => (
  (session?.sessionExercises || []).reduce(
    (total, exercise) => total + (exercise.sets || []).filter((set) => !set.completed).length,
    0
  )
);

const formatPreviousSet = (set, trackingType, weightUnit) => {
  if (!set) return '';
  if (trackingType === 'duration') {
    return set.durationSeconds === undefined ? '' : `${set.durationSeconds} sec`;
  }
  if (trackingType === 'distance') {
    return set.distanceMeters === undefined ? '' : `${set.distanceMeters} m`;
  }
  const values = [];
  if (set.weightKg !== undefined) {
    const weight = weightUnit === 'lbs' ? set.weightKg * LBS_PER_KG : set.weightKg;
    values.push(`${Number(weight.toFixed(1))} ${weightUnit}`);
  }
  if (set.reps !== undefined) values.push(`${set.reps} reps`);
  return values.join(' × ');
};

const canMarkAllFilledSetsComplete = (session) => (
  (session?.sessionExercises || []).every((exercise) => (
    (exercise.sets || []).every((set) => (
      set.completed || getRequiredSetValue(set, exercise.trackingType) !== undefined
    ))
  ))
);

const replaceDraftExercise = (session, exerciseIndex, update) => ({
  ...session,
  sessionExercises: session.sessionExercises.map((exercise, index) => (
    index === exerciseIndex ? update(exercise) : exercise
  )),
});

export default function WorkoutSessionsView({
  active,
  activeSplit,
  activeSplitDay,
  isTodaySkipped,
  timeZone,
  weightUnit,
  onLogProgress,
  onSkipExercise,
  onWorkoutChanged,
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const ownerId = user?._id || user?.id;
  const [progressionPreferences, setProgressionPreferences] = useState({
    enabled: true,
    weightSteps: {},
  });
  const [preferencesOwnerId, setPreferencesOwnerId] = useState('');
  const [preferencesWritable, setPreferencesWritable] = useState(false);
  const [progressionPreferencesError, setProgressionPreferencesError] = useState('');
  const [dismissedSuggestions, setDismissedSuggestions] = useState({});
  const isProgressionEnabled = (
    preferencesOwnerId === String(ownerId) && progressionPreferences.enabled
  );
  useEffect(() => {
    if (!ownerId) return;
    try {
      setProgressionPreferences(loadProgressionPreferences(ownerId));
      setPreferencesWritable(true);
      setProgressionPreferencesError('');
    } catch (error) {
      setPreferencesWritable(false);
      setProgressionPreferencesError(error.message || 'Could not load progression preferences.');
    }
    setPreferencesOwnerId(String(ownerId));
  }, [ownerId]);
  useEffect(() => {
    if (!ownerId || preferencesOwnerId !== String(ownerId) || !preferencesWritable) return;
    try {
      saveProgressionPreferences(ownerId, progressionPreferences);
      setProgressionPreferencesError('');
    } catch (error) {
      setProgressionPreferencesError(error.message || 'Could not save progression preferences.');
    }
  }, [ownerId, preferencesOwnerId, preferencesWritable, progressionPreferences]);
  const localQueryKey = useMemo(
    () => ['fitness', 'sessions', 'local-drafts', ownerId],
    [ownerId]
  );
  const [draft, setDraft] = useState(null);
  const [isOnline, setIsOnline] = useState(() => (
    typeof navigator === 'undefined' || navigator.onLine
  ));
  const [syncStatus, setSyncStatus] = useState('checking');
  const [syncError, setSyncError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [conflictServer, setConflictServer] = useState(null);
  const [conflictDraft, setConflictDraft] = useState(null);
  const [selectedExerciseId, setSelectedExerciseId] = useState('');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [muscleGroupFilter, setMuscleGroupFilter] = useState('all');
  const [equipmentFilter, setEquipmentFilter] = useState('all');
  const [finishDialogOpen, setFinishDialogOpen] = useState(false);
  const [skipTarget, setSkipTarget] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [skipDialogMode, setSkipDialogMode] = useState('');
  const [skipReason, setSkipReason] = useState('');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [working, setWorking] = useState('');
  const [notice, setNotice] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restDuration, setRestDuration] = useState(90);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restEndsAt, setRestEndsAt] = useState(null);
  const [finishButtonResult, setFinishButtonResult] = useState(null);
  const [completionSummary, setCompletionSummary] = useState(null);
  const finishDialogRef = useDialogFocus(finishDialogOpen, () => {
    if (!working) setFinishDialogOpen(false);
  });
  const summaryDialogRef = useDialogFocus(Boolean(completionSummary), () => {
    setCompletionSummary(null);
  });
  const skipDialogRef = useDialogFocus(Boolean(skipDialogMode), () => {
    if (!working) setSkipDialogMode('');
  });
  const discardDialogRef = useDialogFocus(discardDialogOpen, () => {
    if (!working) setDiscardDialogOpen(false);
  });
  const draftRef = useRef(null);
  const hydratedRef = useRef(false);
  const syncPromiseRef = useRef(null);
  const saveTimerRef = useRef(null);
  const startRestTimer = (duration = restDuration) => {
    setRestEndsAt(Date.now() + duration * 1000);
    setRestRemaining(duration);
  };
  const resetRestTimer = () => {
    setRestEndsAt(null);
    setRestRemaining(0);
  };

  const activeSessionQuery = useQuery({
    queryKey: ['fitness', 'sessions', 'active'],
    queryFn: ({ signal }) => fitnessApi.getActiveWorkoutSession({ signal }),
    networkMode: 'always',
    enabled: active,
    retry: false,
    refetchOnWindowFocus: true,
  });
  const localDraftsQuery = useQuery({
    queryKey: localQueryKey,
    queryFn: () => getWorkoutSessionDrafts(ownerId),
    networkMode: 'always',
    enabled: active && Boolean(ownerId),
    retry: false,
    staleTime: Infinity,
  });
  const exercisesQuery = useQuery({
    queryKey: ['fitness', 'exercises'],
    queryFn: ({ signal }) => fitnessApi.getExercises({ signal }),
    enabled: active,
    staleTime: 5 * 60 * 1000,
  });
  const sessionsQuery = useQuery({
    queryKey: ['fitness', 'sessions', 'history', 0],
    queryFn: ({ signal }) => fitnessApi.getWorkoutSessions(0, { signal }),
    enabled: active,
    staleTime: 30 * 1000,
  });
  const legacyWorkoutsQuery = useQuery({
    queryKey: ['fitness', 'workouts', 'repeat-last'],
    queryFn: ({ signal }) => fitnessApi.getWorkoutHistory(0, { signal }),
    enabled: active,
    staleTime: 30 * 1000,
  });
  const workoutHistoryReady = sessionsQuery.data !== undefined
    && legacyWorkoutsQuery.data !== undefined;
  const completedWorkoutToday = hasCompletedWorkoutToday({
    sessions: sessionsQuery.data,
    legacyWorkouts: legacyWorkoutsQuery.data,
    timeZone,
  });
  const exercises = exercisesQuery.data || [];
  const completedSessions = useMemo(
    () => (sessionsQuery.data || []).filter((session) => session.status === 'completed'),
    [sessionsQuery.data]
  );
  const latestLegacyWorkout = useMemo(() => {
    const workouts = legacyWorkoutsQuery.data || [];
    if (!workouts.length) return undefined;
    const latest = workouts[0];
    const legacyWorkouts = latest.sessionId
      ? workouts.filter((workout) => workout.sessionId === latest.sessionId).reverse()
      : [latest];
    return { ...latest, legacyWorkouts };
  }, [legacyWorkoutsQuery.data]);
  const latestCompletedSession = useMemo(() => {
    const latestSession = completedSessions[0];
    if (!latestSession) return latestLegacyWorkout;
    if (!latestLegacyWorkout) return latestSession;
    const sessionDate = new Date(latestSession.endedAt || latestSession.startedAt).getTime();
    const legacyDate = new Date(latestLegacyWorkout.workoutDate).getTime();
    return sessionDate >= legacyDate ? latestSession : latestLegacyWorkout;
  }, [completedSessions, latestLegacyWorkout]);
  const visibleExercises = useMemo(() => {
    const recentNames = new Set([
      ...(legacyWorkoutsQuery.data || []).slice(0, 20).map((workout) => workout.exerciseName),
      ...completedSessions.flatMap((session) => (
        session.sessionExercises || []
      ).map((exercise) => exercise.exerciseName)),
    ].map((name) => String(name || '').toLowerCase()));
    return exercises
      .filter((exercise) => (
        exercise.name.toLowerCase().includes(exerciseSearch.trim().toLowerCase())
        && (muscleGroupFilter === 'all' || exercise.muscleGroup === muscleGroupFilter)
        && (equipmentFilter === 'all' || exercise.equipment === equipmentFilter)
      ))
      .sort((first, second) => (
        Number(recentNames.has(second.name.toLowerCase()))
        - Number(recentNames.has(first.name.toLowerCase()))
        || first.name.localeCompare(second.name)
      ));
  }, [
    completedSessions,
    equipmentFilter,
    exerciseSearch,
    exercises,
    legacyWorkoutsQuery.data,
    muscleGroupFilter,
  ]);
  const selectedWeightUnit = draft?.session?.weightUnit || weightUnit;
  const progressionByExercise = useMemo(() => {
    const progression = new Map();
    for (const [index, exercise] of (draft?.session.sessionExercises || []).entries()) {
      const exerciseInfo = exercises.find((item) => (
        (exercise.exerciseId && String(item._id) === String(exercise.exerciseId))
        || (exercise.customExerciseId
          && String(item.customExerciseId || item._id) === String(exercise.customExerciseId))
        || item.name?.toLowerCase() === exercise.exerciseName?.toLowerCase()
      ));
      const progressionExercise = {
        ...exercise,
        equipment: exerciseInfo?.equipment,
      };
      const preferenceKey = getExercisePreferenceKey(exercise);
      const savedStep = progressionPreferences.weightSteps[preferenceKey];
      const defaultStep = getDefaultWeightStep(exerciseInfo?.equipment, selectedWeightUnit);
      const weightStep = savedStep
        ? convertWeightStep(savedStep.value, savedStep.unit, selectedWeightUnit)
        : defaultStep;
      const result = getExerciseProgression({
        exercise: progressionExercise,
        sessions: completedSessions,
        legacyWorkouts: legacyWorkoutsQuery.data,
        weightUnit: selectedWeightUnit,
        weightStep,
        targetMinReps: exercise.sets?.[0]?.targetMinReps || 8,
        targetMaxReps: exercise.sets?.[0]?.targetMaxReps || 12,
        plannedSets: exercise.sets?.length || 1,
      });
      progression.set(index, {
        ...result,
        preferenceKey,
        weightStep,
        equipment: exerciseInfo?.equipment,
      });
    }
    return progression;
  }, [
    completedSessions,
    draft?.session.sessionExercises,
    exercises,
    legacyWorkoutsQuery.data,
    progressionPreferences.weightSteps,
    selectedWeightUnit,
  ]);
  const completedSetCount = countCompletedSets(draft?.session);
  const incompleteSetCount = countIncompleteSets(draft?.session);
  const syncStatusDetails = {
    checking: { label: 'Checking sync…', color: 'text-[var(--color-muted)]' },
    saving: { label: 'Saving…', color: 'text-[var(--color-warning)]' },
    offline: { label: 'Saved on this device', color: 'text-[var(--color-warning)]' },
    pending: { label: 'Changes waiting to save', color: 'text-[var(--color-warning)]' },
    conflict: { label: 'Needs your choice', color: 'text-[var(--color-danger)]' },
    error: { label: 'Sync error', color: 'text-[var(--color-danger)]' },
    saved: { label: 'Saved', color: 'text-[var(--color-success)]' },
  };
  const syncStatusInfo = syncStatusDetails[syncStatus] || syncStatusDetails.checking;
  const startDisabledReason = working
    ? 'A workout action is already in progress.'
    : activeSessionQuery.isPending || localDraftsQuery.isPending
      ? 'Checking for a saved workout before starting.'
    : !workoutHistoryReady
      ? 'Waiting for workout history to load.'
      : isTodaySkipped
        ? 'Today is already marked as skipped.'
        : completedWorkoutToday
          ? 'A workout is already completed for today.'
          : !isOnline && Boolean(localDraftsQuery.error)
            ? 'Offline recovery is unavailable on this device.'
            : '';
  const activeActionDisabledReason = working
    ? 'Wait for the current workout action to finish.'
    : !isOnline
      ? 'Reconnect to finish, skip, or discard this workout.'
      : syncStatus === 'conflict'
        ? 'Resolve the sync conflict before continuing.'
        : '';
  const finishDisabledReason = activeActionDisabledReason
    || (!completedSetCount ? 'Complete at least one set before finishing.' : '');

  useEffect(() => {
    if (!draft?.session?.startedAt) {
      setElapsedSeconds(0);
      return undefined;
    }
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(
        0,
        Math.floor((Date.now() - new Date(draft.session.startedAt).getTime()) / 1000)
      ));
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [draft?.session?.startedAt]);

  useEffect(() => {
    if (!restEndsAt) {
      setRestRemaining(0);
      return undefined;
    }
    const updateRemaining = () => {
      const remaining = getRestSecondsRemaining(restEndsAt);
      setRestRemaining(remaining);
      if (!remaining) setRestEndsAt(null);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    document.addEventListener('visibilitychange', updateRemaining);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', updateRemaining);
    };
  }, [restEndsAt]);

  const replaceDraft = useCallback((nextDraft) => {
    draftRef.current = nextDraft;
    setDraft(nextDraft);
  }, []);

  const storeDraft = useCallback(async (nextDraft) => {
    try {
      await saveWorkoutSessionDraft(ownerId, nextDraft);
      setStorageError('');
      queryClient.setQueryData(localQueryKey, (current = []) => {
        const remaining = current.filter((entry) => entry.sessionId !== nextDraft.sessionId);
        return [...remaining, nextDraft];
      });
      return true;
    } catch (error) {
      setStorageError(error.message || 'Could not save an offline copy of this workout.');
      return false;
    }
  }, [localQueryKey, ownerId, queryClient]);

  const removeLocalDraft = useCallback(async (sessionId) => {
    try {
      await deleteWorkoutSessionDraft(ownerId, sessionId);
      queryClient.setQueryData(localQueryKey, (current = []) => (
        current.filter((entry) => entry.sessionId !== sessionId)
      ));
      setStorageError('');
      return true;
    } catch (error) {
      setStorageError(error.message || 'Could not remove the offline workout copy.');
      return false;
    }
  }, [localQueryKey, ownerId, queryClient]);

  const runSync = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setSyncStatus('offline');
      return false;
    }

    setSyncStatus('saving');
    setSyncError('');
    let synced = false;
    try {
      while (true) {
        const sending = draftRef.current;
        if (!sending || (!sending.pendingStart && !sending.dirty)) {
          synced = true;
          break;
        }

        if (sending.pendingStart) {
          const startingVersion = sending.localVersion || 0;
          const remote = await fitnessApi.startWorkoutSession(sending.startPayload);
          const latest = draftRef.current || sending;
          const changedWhileStarting = (latest.localVersion || 0) !== startingVersion;
          const nextDraft = {
            ...latest,
            pendingStart: false,
            baseRevision: remote.revision,
            dirty: changedWhileStarting || latest.dirty,
            session: {
              ...remote,
              ...(changedWhileStarting
                ? {
                  sessionExercises: latest.session.sessionExercises,
                  notes: latest.session.notes,
                }
                : {}),
            },
          };
          replaceDraft(nextDraft);
          await storeDraft(nextDraft);
          continue;
        }

        const remote = await fitnessApi.updateWorkoutSession(
          sending.sessionId,
          {
            revision: sending.baseRevision,
            exercises: (sending.session.sessionExercises || []).map(toUpdateExercise),
            notes: sending.session.notes || '',
          }
        );
        const latest = draftRef.current || sending;
        const changedDuringSave = (latest.localVersion || 0) !== (sending.localVersion || 0);
        const nextDraft = {
          ...latest,
          baseRevision: remote.revision,
          dirty: changedDuringSave,
          session: changedDuringSave
            ? {
              ...remote,
              sessionExercises: latest.session.sessionExercises,
              notes: latest.session.notes,
            }
            : remote,
        };
        replaceDraft(nextDraft);
        await storeDraft(nextDraft);
      }

      setSyncStatus('saved');
      synced = true;
    } catch (error) {
      synced = false;
      if (error?.response?.status === 409) {
        setSyncStatus('conflict');
        setSyncError(getApiErrorMessage(
          error,
          'This workout changed elsewhere. Choose which version to keep.'
        ));
        try {
          const currentDraft = draftRef.current;
          if (currentDraft && !currentDraft.pendingStart) {
            const remote = await fitnessApi.getWorkoutSession(currentDraft.sessionId);
            setConflictServer(remote);
          }
        } catch (reloadError) {
          setSyncError(getApiErrorMessage(
            reloadError,
            'The server version could not be loaded. Your device copy is still saved.'
          ));
        }
      } else if (!error?.response || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        setIsOnline(false);
        setSyncStatus('offline');
        setSyncError('Offline. Your edits are saved on this device and will sync when you reconnect.');
      } else {
        setSyncStatus('error');
        setSyncError(getApiErrorMessage(error, 'Could not sync this workout. Your device copy is saved.'));
      }
    }
    return synced;
  }, [replaceDraft, storeDraft]);

  // A caller that arrives mid-save waits for that same save.
  const flushDraft = useCallback(() => {
    syncPromiseRef.current ??= runSync().finally(() => { syncPromiseRef.current = null; });
    return syncPromiseRef.current;
  }, [runSync]);

  useEffect(() => {
    if (
      !active
      || !ownerId
      || hydratedRef.current
      || !activeSessionQuery.isFetched
      || !localDraftsQuery.isFetched
    ) return;

    hydratedRef.current = true;
    const localCandidates = [...(localDraftsQuery.data || [])]
      .filter((entry) => (
        entry.pendingStart || entry.dirty || entry.session?.status === 'in_progress'
      ))
      .sort((first, second) => (
        new Date(second.updatedAt || 0) - new Date(first.updatedAt || 0)
      ));
    const local = localCandidates[0];
    const remote = activeSessionQuery.data;

    if (remote) {
      const remoteDraft = {
        sessionId: remote.sessionId,
        session: remote,
        startPayload: null,
        pendingStart: false,
        dirty: false,
        baseRevision: remote.revision,
        localVersion: 0,
      };
      if (local?.sessionId === remote.sessionId) {
        const hasRevisionConflict = (
          local.dirty
          && !local.pendingStart
          && local.baseRevision !== remote.revision
        );
        const restored = {
          ...remoteDraft,
          ...local,
          session: {
            ...remote,
            ...(local.dirty || local.pendingStart
              ? {
                sessionExercises: local.session.sessionExercises,
                notes: local.session.notes,
              }
              : {}),
          },
          pendingStart: false,
          baseRevision: remote.revision,
          dirty: Boolean(local.dirty || local.pendingStart),
        };
        replaceDraft(restored);
        if (hasRevisionConflict) {
          setConflictServer(remote);
          setSyncStatus('conflict');
          setSyncError('The server has newer edits than this device. Choose which version to keep.');
        } else if (restored.dirty) {
          setSyncStatus('pending');
        } else {
          setSyncStatus('saved');
        }
      } else {
        replaceDraft(remoteDraft);
        setSyncStatus('saved');
        if (local?.pendingStart) {
          setConflictDraft(local);
          setSyncStatus('conflict');
          setSyncError('Another workout is already active. Your unsynced workout is still on this device.');
        }
        void storeDraft(remoteDraft);
      }
    } else if (local && (local.pendingStart
      || (activeSessionQuery.error && local.session?.status === 'in_progress'))) {
      replaceDraft(local);
      setSyncStatus(local.pendingStart || local.dirty ? 'pending' : 'saved');
    } else {
      replaceDraft(null);
      setSyncStatus(activeSessionQuery.error ? 'error' : 'saved');
    }
  }, [
    active,
    activeSessionQuery.data,
    activeSessionQuery.error,
    activeSessionQuery.isFetched,
    localDraftsQuery.data,
    localDraftsQuery.isFetched,
    ownerId,
    storeDraft,
  ]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void activeSessionQuery.refetch();
      void flushDraft();
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (draftRef.current?.dirty || draftRef.current?.pendingStart) {
        setSyncStatus('offline');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [activeSessionQuery.refetch, flushDraft]);

  useEffect(() => {
    if (!active || (!draft?.dirty && !draft?.pendingStart)) return undefined;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushDraft();
    }, 650);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [active, draft?.dirty, draft?.localVersion, draft?.pendingStart, flushDraft]);

  const editSession = (update) => {
    const current = draftRef.current;
    if (!current) return;
    const nextDraft = {
      ...current,
      session: update(current.session),
      dirty: true,
      localVersion: (current.localVersion || 0) + 1,
    };
    replaceDraft(nextDraft);
    setSyncStatus('pending');
    setSyncError('');
    void storeDraft(nextDraft);
  };

  const dismissSuggestion = (sessionId, preferenceKey) => {
    setDismissedSuggestions((current) => ({
      ...current,
      [`${sessionId}:${preferenceKey}`]: true,
    }));
  };

  const useProgressionSuggestion = (exerciseIndex, result) => {
    const currentDraft = draftRef.current;
    const suggestion = result?.suggestion;
    const exercise = currentDraft?.session.sessionExercises?.[exerciseIndex];
    if (!currentDraft || !exercise || !suggestion) return;

    editSession((session) => replaceDraftExercise(
      session,
      exerciseIndex,
      (currentExercise) => ({
        ...currentExercise,
        sets: applyProgressionSuggestion(
          currentExercise.sets,
          suggestion,
          createBlankSet(currentExercise.trackingType, {
            minReps: currentExercise.sets[0]?.targetMinReps,
            maxReps: currentExercise.sets[0]?.targetMaxReps,
          })
        ),
      })
    ));
    dismissSuggestion(currentDraft.sessionId, result.preferenceKey);
  };

  const updateWeightStep = (preferenceKey, value) => {
    const step = Number(value);
    if (!Number.isFinite(step) || step <= 0) return;
    setProgressionPreferences((current) => ({
      ...current,
      weightSteps: {
        ...current.weightSteps,
        [preferenceKey]: { value: step, unit: selectedWeightUnit },
      },
    }));
  };

  const beginSession = async (mode, sourceSessionId) => {
    if (working || draft || isTodaySkipped || completedWorkoutToday) return;
    if (!workoutHistoryReady) {
      setSyncError('Could not verify today’s workout status. Reload your workout history and try again.');
      return;
    }
    if (mode === 'plan' && (!activeSplit || !activeSplitDay || activeSplitDay.isRest)) return;
    if (mode === 'repeat_last' && !latestCompletedSession) return;

    const sessionId = createSessionId();
    const startPayload = {
      sessionId,
      mode,
      weightUnit,
      timeZone,
      ...(sourceSessionId ? { sourceSessionId } : {}),
      ...(mode === 'plan' ? { splitId: activeSplit._id } : {}),
    };
    const localSession = mode === 'repeat_last'
      ? makeRepeatDraft(latestCompletedSession, sessionId, weightUnit, timeZone)
      : buildLocalSession({
        sessionId,
        mode,
        activeSplit,
        activeSplitDay,
        exercises,
        weightUnit,
        timeZone,
      });
    setWorking('starting');
    setSyncError('');
    setNotice('');
    setDismissedSuggestions({});
    try {
      let session = null;
      let pendingStart = false;
      if (isOnline) {
        try {
          session = await fitnessApi.startWorkoutSession(startPayload);
        } catch (error) {
          if (error?.response) throw error;
          pendingStart = true;
        }
      } else {
        pendingStart = true;
      }
      const nextDraft = {
        sessionId,
        session: session || localSession,
        startPayload,
        pendingStart,
        dirty: false,
        baseRevision: session?.revision ?? 0,
        localVersion: 0,
      };
      if (pendingStart) {
        const stored = await storeDraft(nextDraft);
        if (!stored) throw new Error('Could not save this offline workout on this device.');
        setSyncStatus('offline');
      } else {
        replaceDraft(nextDraft);
        await storeDraft(nextDraft);
        setSyncStatus('saved');
        queryClient.setQueryData(['fitness', 'sessions', 'active'], session);
      }
      replaceDraft(nextDraft);
      await onWorkoutChanged?.();
    } catch (error) {
      setSyncError(error?.response
        ? getApiErrorMessage(error, 'Could not start this workout.')
        : error.message || 'Could not start this workout.');
      setSyncStatus('error');
    } finally {
      setWorking('');
    }
  };

  const addExercise = () => {
    if (!selectedExerciseId) return;
    addExerciseById(selectedExerciseId);
  };

  const addExerciseById = useCallback((exerciseId) => {
    const currentDraft = draftRef.current;
    if (!exerciseId || !currentDraft) return false;
    const exercise = exercises.find((item) => item._id === exerciseId);
    if (!exercise) return false;
    const trackingType = resolveTrackingType(exercise);
    const nextDraft = {
      ...currentDraft,
      session: {
        ...currentDraft.session,
        sessionExercises: [
          ...(currentDraft.session.sessionExercises || []),
          {
            ...(exercise.customExerciseId
              ? { customExerciseId: exercise.customExerciseId }
              : { exerciseId: exercise._id }),
            exerciseName: exercise.name,
            trackingType,
            notes: '',
            sets: [createBlankSet(trackingType)],
          },
        ],
      },
      dirty: true,
      localVersion: (currentDraft.localVersion || 0) + 1,
    };
    replaceDraft(nextDraft);
    setSyncStatus('pending');
    setSyncError('');
    void storeDraft(nextDraft);
    setSelectedExerciseId('');
    return true;
  }, [exercises, replaceDraft, storeDraft]);

  const updateExercise = (exerciseIndex, changes) => {
    editSession((session) => replaceDraftExercise(
      session,
      exerciseIndex,
      (exercise) => ({ ...exercise, ...changes })
    ));
  };

  const moveExercise = (exerciseIndex, direction) => {
    editSession((session) => {
      const nextExercises = [...session.sessionExercises];
      const destination = exerciseIndex + direction;
      if (destination < 0 || destination >= nextExercises.length) return session;
      [nextExercises[exerciseIndex], nextExercises[destination]] = [
        nextExercises[destination],
        nextExercises[exerciseIndex],
      ];
      return { ...session, sessionExercises: nextExercises };
    });
  };

  const updateSet = (exerciseIndex, setIndex, field, value) => {
    if (field === 'completed' && value) startRestTimer();
    editSession((session) => replaceDraftExercise(session, exerciseIndex, (exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set, index) => {
        if (index !== setIndex) return set;
        if (field === 'completed') return { ...set, completed: value };
        const clearsRequiredValue = (
          (field === 'reps' && exercise.trackingType === 'reps')
          || (field === 'durationSeconds' && exercise.trackingType === 'duration')
          || (field === 'distanceMeters' && exercise.trackingType === 'distance')
        );
        if (value === '') {
          return {
            ...set,
            [field]: undefined,
            ...(clearsRequiredValue ? { completed: false } : {}),
          };
        }
        const numericValue = Number(value);
        return {
          ...set,
          [field]: Number.isFinite(numericValue) ? numericValue : undefined,
        };
      }),
    })));
  };

  const toggleSet = (exerciseIndex, setIndex, previous) => {
    const exercise = draftRef.current?.session.sessionExercises[exerciseIndex];
    const set = exercise?.sets[setIndex];
    if (!set) return;
    const next = { ...set, completed: !set.completed };
    if (next.completed) {
      ['reps', 'weightKg', 'durationSeconds', 'distanceMeters'].forEach((key) => {
        if (next[key] === undefined && previous?.[key] !== undefined) next[key] = previous[key];
      });
      if (getRequiredSetValue(next, exercise.trackingType) === undefined) return;
      startRestTimer();
    }
    editSession((session) => replaceDraftExercise(session, exerciseIndex, (current) => ({
      ...current,
      sets: current.sets.map((item, index) => (index === setIndex ? next : item)),
    })));
  };

  const addSet = (exerciseIndex) => {
    editSession((session) => replaceDraftExercise(session, exerciseIndex, (exercise) => ({
      ...exercise,
      sets: [
        ...exercise.sets,
        exercise.sets.length
          ? { ...exercise.sets[exercise.sets.length - 1], completed: false }
          : createBlankSet(exercise.trackingType),
      ],
    })));
  };

  const removeSet = (exerciseIndex, setIndex) => {
    editSession((session) => replaceDraftExercise(session, exerciseIndex, (exercise) => ({
      ...exercise,
      sets: exercise.sets.filter((_set, index) => index !== setIndex),
    })));
  };

  const removeExercise = (exerciseIndex) => {
    editSession((session) => ({
      ...session,
      sessionExercises: session.sessionExercises.filter((_exercise, index) => index !== exerciseIndex),
    }));
  };

  const openFinishDialog = () => {
    if (!completedSetCount) {
      setSyncError('Complete at least one set before finishing this workout.');
      return;
    }
    setFinishDialogOpen(true);
  };

  const finishSession = async (incompleteAction) => {
    if (!draft || working) return;
    resetRestTimer();
    setWorking('finishing');
    setFinishButtonResult(null);
    setSyncError('');
    const saved = await flushDraft();
    if (!saved) {
      setWorking('');
      setFinishDialogOpen(false);
      return;
    }
    try {
      const result = await fitnessApi.finishWorkoutSession(draft.sessionId, { incompleteAction });
      const completedSession = result.session;
      const finishedExercises = completedSession.sessionExercises || [];
      const finishedSets = finishedExercises.flatMap((exercise) => (
        (exercise.sets || []).filter((set) => set.completed)
      ));
      const improvedExercises = getImprovedExerciseNames(
        completedSession,
        (exercise) => collectExerciseHistory({
          exercise,
          sessions: completedSessions,
          legacyWorkouts: legacyWorkoutsQuery.data,
        })
      );
      const volumeKg = finishedSets.reduce((total, set) => (
        total + (set.weightKg || 0) * (set.reps || 0)
      ), 0);
      setCompletionSummary({
        durationMinutes: Math.max(
          0,
          Math.round((
            new Date(completedSession.endedAt).getTime()
            - new Date(completedSession.startedAt).getTime()
          ) / 60000)
        ),
        exerciseCount: finishedExercises.filter(
          (exercise) => exercise.sets?.some((set) => set.completed)
        ).length,
        setCount: finishedSets.length,
        volumeKg,
        xpAwarded: result.xpAwarded,
        improvedExercises,
        progressionEnabled: isProgressionEnabled,
      });
      await removeLocalDraft(draft.sessionId);
      replaceDraft(null);
      setFinishDialogOpen(false);
      setSyncStatus('saved');
      setFinishButtonResult('success');
      queryClient.setQueryData(['fitness', 'sessions', 'active'], null);
      queryClient.setQueryData(['fitness', 'sessions', 'history', 0], (sessions = []) => (
        [
          ...sessions.filter((session) => session.sessionId !== completedSession.sessionId),
          completedSession,
        ].sort((first, second) => (
          new Date(second.startedAt).getTime() - new Date(first.startedAt).getTime()
        ))
      ));
      await queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
      await onWorkoutChanged?.();
    } catch (error) {
      setSyncError(getApiErrorMessage(error, 'Could not finish this workout. Your saved draft is still available.'));
      setSyncStatus('error');
      setFinishButtonResult('error');
    } finally {
      setWorking('');
    }
  };

  const skipActiveSession = async () => {
    if (!draft || working) return;
    resetRestTimer();
    setWorking('skipping');
    setSyncError('');
    const saved = await flushDraft();
    if (!saved) {
      setWorking('');
      setSkipDialogMode('');
      return;
    }
    try {
      await fitnessApi.skipWorkoutSession(
        draft.sessionId,
        skipReason ? { skipReason } : {}
      );
      await removeLocalDraft(draft.sessionId);
      replaceDraft(null);
      setSkipDialogMode('');
      setNotice('Workout marked as skipped. Your saved entries are kept; no XP was awarded.');
      queryClient.setQueryData(['fitness', 'sessions', 'active'], null);
      await queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
      await onWorkoutChanged?.();
    } catch (error) {
      setSyncError(getApiErrorMessage(error, 'Could not skip this workout. Your saved draft is still available.'));
    } finally {
      setWorking('');
    }
  };

  const skipToday = async () => {
    if (working || !isOnline) return;
    resetRestTimer();
    setWorking('skipping-today');
    setSyncError('');
    try {
      await fitnessApi.createSkippedWorkoutSession({
        sessionId: createSessionId(),
        ...(skipReason ? { skipReason } : {}),
        timeZone,
        ...(activeSplit && activeSplitDay && !activeSplitDay.isRest
          ? { splitId: activeSplit._id }
          : {}),
      });
      setSkipDialogMode('');
      setNotice('Today is marked as skipped. No XP was awarded.');
      await queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
      await onWorkoutChanged?.();
    } catch (error) {
      setSyncError(getApiErrorMessage(error, 'Could not mark today as skipped.'));
    } finally {
      setWorking('');
    }
  };

  const confirmSkip = () => (
    skipDialogMode === 'today' ? skipToday() : skipActiveSession()
  );

  const cancelSkip = () => setSkipDialogMode('');

  const discardSession = async () => {
    if (!draft || working) return;
    resetRestTimer();
    setWorking('discarding');
    setSyncError('');
    try {
      if (!draft.pendingStart) await fitnessApi.deleteWorkoutSession(draft.sessionId);
      await removeLocalDraft(draft.sessionId);
      replaceDraft(null);
      setDiscardDialogOpen(false);
      setNotice('Workout draft discarded.');
      queryClient.setQueryData(['fitness', 'sessions', 'active'], null);
      await queryClient.invalidateQueries({ queryKey: ['fitness', 'sessions'] });
    } catch (error) {
      setSyncError(getApiErrorMessage(error, 'Could not discard this workout. Your saved draft is still available.'));
    } finally {
      setWorking('');
    }
  };

  const skipExercise = async () => {
    if (!skipTarget || !draft || !onSkipExercise || working) return;
    resetRestTimer();
    setWorking('skipping-exercise');
    setSyncError('');
    const saved = await flushDraft();
    if (!saved) {
      setWorking('');
      setSkipTarget(null);
      return;
    }
    try {
      await onSkipExercise(skipTarget);
      const index = draft.session.sessionExercises.findIndex(
        (exercise) => exercise.planExerciseIndex === skipTarget.planExerciseIndex
      );
      if (index >= 0) removeExercise(index);
      setSkipTarget(null);
    } catch (error) {
      setSyncError(getApiErrorMessage(error, 'Could not skip this exercise. Your workout is unchanged.'));
    } finally {
      setWorking('');
    }
  };

  const restoreServerDraft = async () => {
    if (!conflictServer) return;
    if (conflictDraft) await removeLocalDraft(conflictDraft.sessionId);
    const restored = {
      sessionId: conflictServer.sessionId,
      session: conflictServer,
      startPayload: null,
      pendingStart: false,
      dirty: false,
      baseRevision: conflictServer.revision,
      localVersion: 0,
    };
    replaceDraft(restored);
    setConflictServer(null);
    setConflictDraft(null);
    setSyncError('');
    setSyncStatus('saved');
    await storeDraft(restored);
  };

  const keepLocalDraft = () => {
    if (!draft || !conflictServer || draft.sessionId !== conflictServer.sessionId) return;
    const kept = {
      ...draft,
      session: {
        ...conflictServer,
        sessionExercises: draft.session.sessionExercises,
        notes: draft.session.notes,
      },
      baseRevision: conflictServer.revision,
      pendingStart: false,
      dirty: true,
      localVersion: (draft.localVersion || 0) + 1,
    };
    replaceDraft(kept);
    setConflictServer(null);
    setSyncError('');
    setSyncStatus('pending');
    void storeDraft(kept);
  };

  const discardConflictingDraft = async () => {
    if (!conflictDraft) return;
    await removeLocalDraft(conflictDraft.sessionId);
    setConflictDraft(null);
    setSyncError('');
    setSyncStatus('saved');
  };

  const retrySync = () => {
    setSyncError('');
    void activeSessionQuery.refetch().then(() => flushDraft());
  };

  const handleSkipExercise = (exercise) => {
    if (exercise.planExerciseIndex === undefined || draft?.session.mode !== 'plan') return;
    setSkipTarget(exercise);
  };

  if (!ownerId) {
    return <p role="alert" className="text-sm text-[var(--color-danger)]">Sign in to track workout sessions.</p>;
  }

  const isRestoring = active && !hydratedRef.current
    && (activeSessionQuery.isPending || localDraftsQuery.isPending);

  return (
    <section className="space-y-4">
      {notice && <p role="status" className="text-sm text-[var(--color-success)]">{notice}</p>}
      {preferencesOwnerId === String(ownerId) && (
        <Card className="flex flex-wrap items-start gap-3 p-3">
          <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={progressionPreferences.enabled}
              onChange={(event) => setProgressionPreferences((current) => ({
                ...current,
                enabled: event.target.checked,
              }))}
            />
            Progressive overload suggestions
          </label>
          <p className="text-xs text-[var(--color-muted)]">
            Suggestions use completed workouts only. They are never applied automatically.
          </p>
        </Card>
      )}
      {progressionPreferencesError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {progressionPreferencesError}
        </p>
      )}
      {syncError && !draft && (
        <div role="alert" className="rounded-lg border border-[var(--color-danger)]/40 p-3 text-sm text-[var(--color-danger)]">
          <p>{syncError}</p>
          {(syncStatus === 'offline' || syncStatus === 'error') && (
            <Button type="button" className="mt-2" size="sm" variant="secondary" onClick={retrySync}>
              Try sync again
            </Button>
          )}
        </div>
      )}
      {storageError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {storageError} Online changes can still be saved to the server.
        </p>
      )}
      {localDraftsQuery.error && !storageError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          Offline recovery is unavailable: {localDraftsQuery.error.message}
        </p>
      )}
      {isRestoring ? (
        <p role="status" className="text-sm text-[var(--color-muted)]">Checking for a saved workout...</p>
      ) : draft ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-white">
                Workout in progress
              </h2>
              {draft.session.planNameSnapshot && (
                <p className="mt-1 break-words text-sm text-[var(--color-muted)] [overflow-wrap:anywhere]">{draft.session.planNameSnapshot}</p>
              )}
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Your entries save as you go. Finish to count completed sets and award XP.
              </p>
            </div>
            <span role="status" aria-live="polite" className={`rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-xs ${syncStatusInfo.color}`}>
              {syncStatusInfo.label}
            </span>
          </div>
          {!isOnline && (
            <p role="status" className="text-sm text-[var(--color-muted)]">
              Offline. Changes are kept on this device and will sync when you reconnect. Finish, skip, and discard need a connection.
            </p>
          )}
          {(sessionsQuery.error || legacyWorkoutsQuery.error) && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              Exercise history could not be refreshed. Cached suggestions remain available if present.
            </p>
          )}
          {syncStatus === 'conflict' && (
            <div className="flex flex-wrap gap-2">
              {conflictServer && draft.sessionId === conflictServer.sessionId && (
                <Button type="button" size="sm" variant="secondary" onClick={keepLocalDraft}>
                  Keep this device’s edits
                </Button>
              )}
              {conflictServer && (
                <Button type="button" size="sm" variant="secondary" onClick={restoreServerDraft}>
                  Use server version
                </Button>
              )}
              {conflictDraft && (
                <Button type="button" size="sm" variant="secondary" onClick={discardConflictingDraft}>
                  Discard unsynced workout
                </Button>
              )}
            </div>
          )}
          {draft.pendingStart && (
            <p role="status" className="text-sm text-[var(--color-muted)]">
              This workout will be created on the server when you reconnect.
            </p>
          )}
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.36fr)] lg:items-start">
            <div className="min-w-0 space-y-3">
              <div className="space-y-3">
                {(draft.session.sessionExercises || []).map((exercise, index) => {
                  const progression = progressionByExercise.get(index);
                  const suggestionKey = `${draft.sessionId}:${progression?.preferenceKey}`;
                  return (
                    <WorkoutExerciseCard
                      key={(exercise.planExerciseIndex ?? exercise.exerciseId ?? exercise.exerciseName) + '-' + index}
                      exercise={{ ...exercise, equipment: progression?.equipment }}
                      previousSets={progression?.history[0]?.sets}
                      weightUnit={selectedWeightUnit}
                      busy={Boolean(working)}
                      isFirst={index === 0}
                      isLast={index === draft.session.sessionExercises.length - 1}
                      canSkip={draft.session.mode === 'plan' && exercise.planExerciseIndex !== undefined && isOnline && Boolean(onSkipExercise)}
                      progression={progression}
                      progressionEnabled={isProgressionEnabled}
                      suggestionDismissed={Boolean(dismissedSuggestions[suggestionKey])}
                      weightStep={progression?.weightStep || getDefaultWeightStep(undefined, selectedWeightUnit)}
                      onUseSuggestion={() => useProgressionSuggestion(index, progression)}
                      onDismissSuggestion={() => dismissSuggestion(draft.sessionId, progression?.preferenceKey)}
                      onWeightStepChange={(value) => updateWeightStep(progression?.preferenceKey, value)}
                      onSetChange={(setIndex, field, value) => updateSet(index, setIndex, field, value)}
                      onToggleSet={(setIndex, previous) => toggleSet(index, setIndex, previous)}
                      onAddSet={() => addSet(index)}
                      onRemoveSet={(setIndex) => removeSet(index, setIndex)}
                      onNote={(notes) => updateExercise(index, { notes })}
                      onMove={(direction) => moveExercise(index, direction)}
                      onSkip={() => handleSkipExercise(exercise)}
                      onRemove={() => (exercise.sets.some((set) => set.completed) ? setRemoveTarget(index) : removeExercise(index))}
                    />
                  );
                })}
              </div>
              <ExercisePicker
                key={draft.sessionId}
                startOpen={!draft.session.sessionExercises?.length}
                exercises={visibleExercises}
                allExercises={exercises}
                search={exerciseSearch}
                onSearch={setExerciseSearch}
                muscleGroup={muscleGroupFilter}
                onMuscleGroup={setMuscleGroupFilter}
                equipment={equipmentFilter}
                onEquipment={setEquipmentFilter}
                loading={exercisesQuery.isPending}
                disabled={Boolean(working)}
                onAdd={addExerciseById}
              />
              {exercisesQuery.error && (
                <p role="alert" className="text-sm text-[var(--color-danger)]">
                  {getApiErrorMessage(exercisesQuery.error, 'Could not load the exercise library.')}
                  <button type="button" className="ml-2 min-h-11 underline" onClick={() => exercisesQuery.refetch()}>
                    Try again
                  </button>
                </p>
              )}
            </div>
            <aside className="min-w-0 space-y-3 lg:sticky lg:top-16">
              <Input
                label="Session notes (optional)"
                value={draft.session.notes || ''}
                onChange={(event) => editSession((session) => ({ ...session, notes: event.target.value }))}
                placeholder="Add a note about this workout"
              />
              <p className="text-xs text-[var(--color-muted)]">
                {completedSetCount} completed {completedSetCount === 1 ? 'set' : 'sets'}
                {incompleteSetCount ? ` · ${incompleteSetCount} unfinished` : ''}
              </p>
              {(syncError || storageError || activeSessionQuery.error) && (
                <div role="alert" className="rounded-lg border border-[var(--color-danger)]/40 p-3 text-sm text-[var(--color-danger)]">
                  {syncError && <p>{syncError}</p>}
                  {storageError && <p>{storageError} Online changes can still be saved to the server.</p>}
                  {activeSessionQuery.error && (
                    <p>{getApiErrorMessage(activeSessionQuery.error, 'Could not check the workout with the server.')}</p>
                  )}
                  {(syncStatus === 'offline' || syncStatus === 'error') && (
                    <Button type="button" className="mt-2" size="sm" variant="secondary" onClick={retrySync}>
                      Try sync again
                    </Button>
                  )}
                </div>
              )}
              <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3 shadow-lg lg:shadow-none">
                {restRemaining > 0 && (
                  <div className="mb-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span role="timer" className="text-lg font-semibold tabular-nums text-[var(--color-text)]">Rest {restRemaining}s</span>
                      <select
                        aria-label="Rest length"
                        className="h-11 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-[var(--color-text)]"
                        value={restDuration}
                        onChange={(event) => {
                          const duration = Number(event.target.value);
                          setRestDuration(duration);
                          startRestTimer(duration);
                        }}
                      >
                        <option value={60}>60 sec</option>
                        <option value={90}>90 sec</option>
                        <option value={120}>120 sec</option>
                      </select>
                      <Button type="button" size="sm" variant="ghost" onClick={resetRestTimer}>Skip rest</Button>
                    </div>
                    <div aria-hidden="true" className="h-1 origin-left rounded bg-[var(--color-accent)] transition-transform duration-1000 motion-reduce:transition-none" style={{ transform: 'scaleX(' + restRemaining / restDuration + ')' }} />
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--color-muted)]">
                    Elapsed {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
                  </p>
                  <ProgressButton
                    type="button"
                    variant="primary"
                    pending={working === 'finishing'}
                    result={finishButtonResult}
                    disabled={
                      !completedSetCount
                      || !isOnline
                      || Boolean(working)
                      || syncStatus === 'conflict'
                    }
                    title={finishDisabledReason || undefined}
                    aria-describedby={finishDisabledReason ? 'finish-workout-disabled-reason' : undefined}
                    onClick={openFinishDialog}
                  >
                    Finish workout
                  </ProgressButton>
                </div>
                {finishDisabledReason && (
                  <p id="finish-workout-disabled-reason" className="mt-2 text-xs text-[var(--color-muted)]">
                    {finishDisabledReason}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--color-line)] pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!isOnline || Boolean(working) || syncStatus === 'conflict'}
                  title={activeActionDisabledReason || undefined}
                  onClick={() => {
                    setSkipReason('');
                    setSkipDialogMode('active');
                  }}
                >
                  Skip workout
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!isOnline || Boolean(working) || syncStatus === 'conflict'}
                  title={activeActionDisabledReason || undefined}
                  onClick={() => setDiscardDialogOpen(true)}
                >
                  Discard draft
                </Button>
              </div>
              {activeActionDisabledReason && (
                <p className="text-xs text-[var(--color-muted)]">{activeActionDisabledReason}</p>
              )}
            </aside>
          </div>
        </div>
      ) : completedWorkoutToday ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 border border-[var(--color-success)]/30 p-5" role="status">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">You Made It Count!</h2>
            <p className="text-sm text-[var(--color-muted)]">
              Every session brings you closer to your goals. See you tomorrow.
            </p>
          </div>
          <Button type="button" variant="accent" onClick={onLogProgress}>
            Log this session with your progress photos
          </Button>
        </Card>
      ) : (
        <>
          {activeSessionQuery.error && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(activeSessionQuery.error, 'Could not check for an active workout.')}
              <button type="button" className="ml-2 underline" onClick={() => activeSessionQuery.refetch()}>
                Try again
              </button>
            </p>
          )}
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold text-white">Start a workout</h2>
            {isTodaySkipped && (
              <p className="text-sm text-[var(--color-muted)]">
                Today’s workout is marked as skipped. You can start again tomorrow.
              </p>
            )}
            {!activeSplit && (
              <p className="text-sm text-[var(--color-muted)]">
                No active plan is needed to start an empty workout.
              </p>
            )}
            {!workoutHistoryReady && (
              <p role="status" className="text-sm text-[var(--color-muted)]">
                Checking whether you’ve completed today’s workout…
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {activeSplit && activeSplitDay && !activeSplitDay.isRest && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={
                    !isOnline && Boolean(localDraftsQuery.error)
                    || isTodaySkipped
                    || completedWorkoutToday
                    || !workoutHistoryReady
                    || Boolean(working)
                    || activeSessionQuery.isPending
                    || localDraftsQuery.isPending
                  }
                  title={startDisabledReason || undefined}
                  onClick={() => beginSession('plan')}
                >
                  {working === 'starting' ? 'Starting…' : `Start ${activeSplitDay.title || 'today’s plan'}`}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                disabled={
                  !isOnline && Boolean(localDraftsQuery.error)
                  || isTodaySkipped
                  || completedWorkoutToday
                  || !workoutHistoryReady
                  || Boolean(working)
                  || activeSessionQuery.isPending
                  || localDraftsQuery.isPending
                }
                title={startDisabledReason || undefined}
                onClick={() => beginSession('empty')}
              >
                Start empty workout
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={
                  !isOnline
                  || isTodaySkipped
                  || completedWorkoutToday
                  || !workoutHistoryReady
                  || Boolean(working)
                  || activeSessionQuery.isPending
                  || localDraftsQuery.isPending
                }
                title={!isOnline ? 'Connect to the internet to mark a rest day.' : startDisabledReason || undefined}
                onClick={() => {
                  setSkipReason('');
                  setSkipDialogMode('today');
                }}
              >
                Take a Rest Day
              </Button>
              {latestCompletedSession && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={
                    !isOnline
                    || isTodaySkipped
                    || completedWorkoutToday
                    || !workoutHistoryReady
                    || Boolean(working)
                    || activeSessionQuery.isPending
                    || localDraftsQuery.isPending
                  }
                  title={!isOnline ? 'Connect to the internet to repeat a workout.' : startDisabledReason || undefined}
                  onClick={() => beginSession('repeat_last', latestCompletedSession.sessionId)}
                >
                  Repeat last workout
                </Button>
              )}
            </div>
            {startDisabledReason && (
              <p className="text-xs text-[var(--color-muted)]">{startDisabledReason}</p>
            )}
            {!isOnline && (
              <p role="status" className="text-xs text-[var(--color-muted)]">
                Offline mode saves new plan or empty workouts on this device. Repeating a workout and marking a rest day need a connection.
              </p>
            )}
            {activeSplitDay?.isRest && (
              <p className="text-xs text-[var(--color-muted)]">
                Today is a recovery day on {activeSplit.name}. You can still start an empty workout.
              </p>
            )}
            {exercisesQuery.isPending && (
              <p className="text-xs text-[var(--color-muted)]">Loading the exercise library…</p>
            )}
            {(sessionsQuery.error || legacyWorkoutsQuery.error) && (
              <p role="alert" className="text-xs text-[var(--color-danger)]">
                Could not verify your workout history. Try again before starting a workout.
                <button
                  type="button"
                  className="ml-2 underline"
                  onClick={() => {
                    void sessionsQuery.refetch();
                    void legacyWorkoutsQuery.refetch();
                  }}
                >
                  Try again
                </button>
              </p>
            )}
          </Card>
        </>
      )}

      {finishDialogOpen && draft && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div
            ref={finishDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-session-title"
            tabIndex={-1}
            className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl sm:pb-6 sm:p-6"
          >
            <h2 id="finish-session-title" className="text-lg font-semibold text-white">Finish this workout?</h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              {incompleteSetCount
                ? `${incompleteSetCount} unfinished sets remain. Choose what to do with them.`
                : 'Your completed sets will be saved and XP will be awarded.'}
            </p>
            {working && <p role="status" className="mt-3 text-sm text-[var(--color-muted)]">Saving and finishing your workout…</p>}
            {!canMarkAllFilledSetsComplete(draft.session) && incompleteSetCount > 0 && (
              <p className="mt-3 text-xs text-[var(--color-muted)]">
                Fill each unfinished set’s required value before marking all sets done.
              </p>
            )}
            <div className="mt-6 flex flex-col justify-end gap-2 sm:flex-row">
              <Button type="button" variant="secondary" onClick={() => setFinishDialogOpen(false)}>
                Keep editing
              </Button>
              {incompleteSetCount > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!canMarkAllFilledSetsComplete(draft.session) || Boolean(working)}
                  title={!canMarkAllFilledSetsComplete(draft.session) ? 'Fill every unfinished set’s required value first.' : undefined}
                  onClick={() => finishSession('mark_done')}
                >
                  Mark all sets done
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                disabled={Boolean(working)}
                onClick={() => finishSession('remove')}
              >
                {incompleteSetCount ? 'Remove unfinished and finish' : 'Finish'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {completionSummary && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div
            ref={summaryDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="workout-summary-title"
            tabIndex={-1}
            className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl sm:pb-6 sm:p-6"
          >
            <h2 id="workout-summary-title" className="text-lg font-semibold text-white">
              Well earned!
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-[var(--color-muted)]">Duration</dt>
                <dd className="mt-1 text-white">{completionSummary.durationMinutes} min</dd>
              </div>
              <div>
                <dt className="text-[var(--color-muted)]">Exercises</dt>
                <dd className="mt-1 text-white">{completionSummary.exerciseCount}</dd>
              </div>
              <div>
                <dt className="text-[var(--color-muted)]">Completed sets</dt>
                <dd className="mt-1 text-white">{completionSummary.setCount}</dd>
              </div>
              <div>
                <dt className="text-[var(--color-muted)]">Volume</dt>
                <dd className="mt-1 text-white">{Math.round(completionSummary.volumeKg * (weightUnit === 'lbs' ? LBS_PER_KG : 1))} {weightUnit}</dd>
              </div>
            </dl>
            {completionSummary.progressionEnabled && (
              <div className="mt-4 rounded-lg border border-[var(--color-line)] p-3">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">Exercise progress</h3>
                {completionSummary.improvedExercises.length ? (
                  <ul className="mt-2 list-inside list-disc text-sm text-[var(--color-success)]">
                    {completionSummary.improvedExercises.map((name) => <li key={name} className="break-words [overflow-wrap:anywhere]">{name}</li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-[var(--color-muted)]">
                    No new best performances this session. Keep building steadily.
                  </p>
                )}
              </div>
            )}
            {completionSummary.xpAwarded > 0 && (
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                {completionSummary.xpAwarded} XP awarded.
              </p>
            )}
            <div className="mt-6 flex justify-end">
              <Button type="button" variant="primary" onClick={() => setCompletionSummary(null)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}

      {skipDialogMode && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div
            ref={skipDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="skip-session-title"
            tabIndex={-1}
            className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl sm:pb-6 sm:p-6"
          >
            <h2 id="skip-session-title" className="text-lg font-semibold text-white">
              {skipDialogMode === 'today' ? 'Skip today?' : 'Skip this workout?'}
            </h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Your saved entries stay in history. A skipped workout is not completed and does not award XP.
            </p>
            {working && <p role="status" className="mt-3 text-sm text-[var(--color-muted)]">Saving and skipping your workout…</p>}
            <fieldset className="mt-4">
              <legend className="mb-2 text-sm text-[var(--color-muted)]">Reason (optional)</legend>
              <div className="flex flex-wrap gap-2">
                {[
                  ['', 'No reason'],
                  ['rest_day', 'Rest day'],
                  ['sick', 'Sick'],
                  ['busy', 'Busy'],
                  ['injury', 'Injury'],
                  ['other', 'Other'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={skipReason === value}
                    className={`min-h-11 rounded-full border px-3 py-1.5 text-sm ${
                      skipReason === value
                        ? 'border-[var(--color-accent)] text-[var(--color-text)]'
                        : 'border-[var(--color-line)] text-[var(--color-muted)]'
                    }`}
                    onClick={() => setSkipReason(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 flex flex-col justify-end gap-3 sm:flex-row">
              <Button type="button" variant="secondary" onClick={cancelSkip}>
                Keep going
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(working)}
                onClick={confirmSkip}
              >
                {working.startsWith('skipping') ? 'Saving…' : skipDialogMode === 'today' ? 'Skip today' : 'Skip workout'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {discardDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div
            ref={discardDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-session-title"
            tabIndex={-1}
            className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl sm:pb-6 sm:p-6"
          >
            <h2 id="discard-session-title" className="text-lg font-semibold text-white">
              Discard this workout draft?
            </h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              This removes the in-progress workout and its unsaved entries.
            </p>
            {working && <p role="status" className="mt-3 text-sm text-[var(--color-muted)]">Discarding the workout draft…</p>}
            <div className="mt-6 flex flex-col justify-end gap-3 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                disabled={working === 'discarding'}
                onClick={() => setDiscardDialogOpen(false)}
              >
                Keep workout
              </Button>
              <HoldButton
                onConfirm={discardSession}
                label="Hold to discard"
                ariaLabel="Press and hold to discard this workout"
                disabled={Boolean(working)}
              />
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        isOpen={removeTarget !== null}
        title="Remove this exercise?"
        message="Its completed sets will be removed too."
        confirmText="Remove exercise"
        onConfirm={() => { removeExercise(removeTarget); setRemoveTarget(null); }}
        onCancel={() => setRemoveTarget(null)}
      />
      <ConfirmModal
        isOpen={Boolean(skipTarget)}
        title="Skip this exercise?"
        message={`${skipTarget?.exerciseName || 'This exercise'} will be marked as skipped. Your saved sets in this workout stay together.`}
        confirmText="Skip exercise"
        loadingText="Skipping..."
        onConfirm={skipExercise}
        onCancel={() => setSkipTarget(null)}
        loading={working === 'skipping-exercise'}
      />
    </section>
  );
}
