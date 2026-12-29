const LBS_PER_KG = 2.20462;
const DAY_MS = 24 * 60 * 60 * 1000;

const asId = (value) => (value === undefined || value === null ? '' : String(value));

const getDate = (session) => new Date(
  session.endedAt || session.startedAt || session.workoutDate || 0
);

const hasSetValue = (set, trackingType) => (
  trackingType === 'duration'
    ? set.durationSeconds !== undefined
    : trackingType === 'distance'
      ? set.distanceMeters !== undefined
      : set.reps !== undefined
);

const normalizeSessionSet = (set) => ({
  ...set,
  weightKg: set.weightKg,
});

const normalizeLegacySet = (set, weightUnit) => ({
  ...set,
  ...(set.weight !== undefined
    ? { weightKg: weightUnit === 'lbs' ? set.weight / LBS_PER_KG : set.weight }
    : {}),
  ...(set.durationSeconds === undefined && set.duration !== undefined
    ? { durationSeconds: Math.round(set.duration * 60) }
    : {}),
  completed: true,
});

const matchesExercise = (record, exercise, isLegacy) => {
  const wantedExerciseId = asId(exercise.exerciseId);
  const wantedCustomId = asId(exercise.customExerciseId);
  if (wantedExerciseId && asId(record.exerciseId) === wantedExerciseId) return true;
  if (wantedCustomId && asId(record.customExerciseId) === wantedCustomId) return true;
  if (
    !isLegacy
    || asId(record.exerciseId)
    || asId(record.customExerciseId)
  ) return false;
  return String(record.exerciseName || '').trim().toLowerCase()
    === String(exercise.exerciseName || exercise.name || '').trim().toLowerCase();
};

const isValidLegacyWorkout = (workout) => (
  Array.isArray(workout.sets)
  && workout.sets.length > 0
  && workout.sets.every((set) => (
    set.completed !== false
    && (
      set.reps !== undefined
      || set.duration !== undefined
      || set.durationSeconds !== undefined
      || set.distanceMeters !== undefined
    )
  ))
);

export const collectExerciseHistory = ({ exercise, sessions = [], legacyWorkouts = [] }) => {
  const completedSessions = sessions.filter((session) => session.status === 'completed');
  const sessionsById = new Map(completedSessions.map((session) => [session.sessionId, session]));
  const history = [];

  for (const session of completedSessions) {
    for (const record of session.sessionExercises || []) {
      if (!matchesExercise(record, exercise, false)) continue;
      const sets = (record.sets || [])
        .filter((set) => set.completed && hasSetValue(set, record.trackingType))
        .map(normalizeSessionSet);
      if (sets.length) {
        history.push({
          date: getDate(session),
          trackingType: record.trackingType || exercise.trackingType || 'reps',
          sets,
          weightUnit: session.weightUnit || 'kg',
          sessionId: session.sessionId,
        });
      }
    }
  }

  for (const workout of legacyWorkouts) {
    if (workout.recordType === 'session' || !isValidLegacyWorkout(workout)) continue;
    const linkedSession = workout.sessionId ? sessionsById.get(workout.sessionId) : null;
    if (linkedSession) continue;
    if (workout.sessionId && !linkedSession) {
      const matchingSession = sessions.find((session) => session.sessionId === workout.sessionId);
      if (matchingSession) continue;
    }
    if (!matchesExercise(workout, exercise, true)) continue;
    const sets = (workout.sets || [])
      .map((set) => normalizeLegacySet(set, workout.weightUnit || 'kg'))
      .filter((set) => hasSetValue(
        set,
        workout.trackingType || exercise.trackingType || 'reps'
      ));
    if (sets.length) {
      history.push({
        date: getDate(workout),
        trackingType: workout.trackingType || exercise.trackingType || 'reps',
        sets,
        weightUnit: workout.weightUnit || 'kg',
        sessionId: workout.sessionId || String(workout._id || workout.workoutDate),
      });
    }
  }

  const unique = new Map();
  for (const entry of history) {
    if (Number.isNaN(entry.date.getTime())) continue;
    const key = `${entry.sessionId}:${entry.trackingType}`;
    if (!unique.has(key)) {
      unique.set(key, entry);
    } else {
      unique.get(key).sets.push(...entry.sets);
    }
  }
  return [...unique.values()]
    .map((entry) => ({
      ...entry,
      bestSet: getBestSet(entry.sets, entry.trackingType),
      volumeKg: entry.sets.reduce(
        (total, set) => total + (set.weightKg || 0) * (set.reps || 0),
        0
      ),
    }))
    .sort((first, second) => second.date - first.date);
};

export const roundDisplayWeight = (weight, weightUnit) => {
  const precision = weightUnit === 'lbs' ? 2 : 10;
  return Math.round((weight + Number.EPSILON) * precision) / precision;
};

const getDefaultStep = (equipment, weightUnit) => {
  if (weightUnit === 'lbs') return 5;
  if (equipment === 'barbell') return 2.5;
  if (equipment === 'dumbbell') return 2;
  return 5;
};

const nextWeightKg = ({ weightKg, weightUnit, step, equipment }) => {
  const displayWeight = weightUnit === 'lbs' ? weightKg * LBS_PER_KG : weightKg;
  const displayStep = Number.isFinite(step) && step > 0
    ? step
    : getDefaultStep(equipment, weightUnit);
  const increasedDisplayWeight = roundDisplayWeight(displayWeight + displayStep, weightUnit);
  return weightUnit === 'lbs'
    ? increasedDisplayWeight / LBS_PER_KG
    : increasedDisplayWeight;
};

const adjustWeightKg = (weightKg, weightUnit, factor) => {
  const displayWeight = weightUnit === 'lbs' ? weightKg * LBS_PER_KG : weightKg;
  const adjustedDisplayWeight = roundDisplayWeight(displayWeight * factor, weightUnit);
  return weightUnit === 'lbs'
    ? adjustedDisplayWeight / LBS_PER_KG
    : adjustedDisplayWeight;
};

const bestSetValue = (set, trackingType) => {
  if (trackingType === 'duration') return set.durationSeconds || 0;
  if (trackingType === 'distance') return set.distanceMeters || 0;
  return set.weightKg !== undefined
    ? set.weightKg * (set.reps || 0)
    : set.reps || 0;
};

export const getBestSet = (sets = [], trackingType = 'reps') => (
  sets.reduce((best, set) => (
    !best || bestSetValue(set, trackingType) > bestSetValue(best, trackingType)
      ? set
      : best
  ), null)
);

export const applyProgressionSuggestion = (
  sourceSets,
  suggestion,
  blankSet = { completed: false }
) => {
  const sets = sourceSets.map((set) => ({ ...set }));
  for (const patch of suggestion?.patches || []) {
    if (patch.setIndex === sets.length && suggestion.addSet) {
      sets.push({ ...blankSet, ...patch.values, completed: false });
    } else if (sets[patch.setIndex] && !sets[patch.setIndex].completed) {
      sets[patch.setIndex] = { ...sets[patch.setIndex], ...patch.values };
    }
  }
  return sets;
};

export const getExerciseProgression = ({
  exercise,
  sessions,
  legacyWorkouts,
  weightUnit = 'kg',
  weightStep,
  targetMinReps = 8,
  targetMaxReps = 12,
  plannedSets = 1,
  now = new Date(),
}) => {
  const history = collectExerciseHistory({ exercise, sessions, legacyWorkouts });
  if (!history.length || plannedSets < 1) {
    return { history, lastPerformance: null, suggestion: null };
  }

  const latest = history[0];
  const trackingType = latest.trackingType || exercise.trackingType || 'reps';
  const lastPerformance = {
    date: latest.date,
    trackingType,
    sets: latest.sets,
    bestSet: getBestSet(latest.sets, trackingType),
    volumeKg: latest.sets.reduce(
      (total, set) => total + (set.weightKg || 0) * (set.reps || 0),
      0
    ),
  };
  const patches = [];
  let action;
  let reason;
  let addSet = false;
  const recentTwo = history.slice(0, 2);
  const isStale = now.getTime() - latest.date.getTime() >= 21 * DAY_MS;
  const hasWeight = latest.sets.some((set) => set.weightKg > 0);
  const isBodyweight = exercise.equipment === 'bodyweight'
    || (!exercise.equipment && !hasWeight);
  const belowMinimumTwice = trackingType === 'reps'
    && recentTwo.length === 2
    && recentTwo.every((entry) => entry.sets.some((set) => set.reps < targetMinReps));

  if (isStale) {
    if (hasWeight) {
      action = 'reduce';
      reason = 'It has been 21 days or more; ease back in with about 10% less weight.';
      latest.sets.forEach((set, setIndex) => {
        if (set.weightKg === undefined) return;
        patches.push({
          setIndex,
          values: {
            weightKg: adjustWeightKg(set.weightKg, weightUnit, 0.9),
            ...(set.reps !== undefined ? { reps: set.reps } : {}),
          },
        });
      });
    } else {
      action = 'repeat';
      reason = 'It has been 21 days or more; repeat your last performance before increasing.';
      latest.sets.forEach((set, setIndex) => {
        const values = {};
        ['reps', 'durationSeconds', 'distanceMeters', 'weightKg'].forEach((key) => {
          if (set[key] !== undefined) values[key] = set[key];
        });
        patches.push({ setIndex, values });
      });
    }
  } else if (trackingType === 'reps' && belowMinimumTwice && hasWeight) {
    action = 'reduce';
    reason = 'You were below the rep range in two sessions in a row; try about 10% less weight.';
    latest.sets.forEach((set, setIndex) => {
      if (set.weightKg === undefined) return;
      patches.push({
        setIndex,
        values: {
          weightKg: adjustWeightKg(set.weightKg, weightUnit, 0.9),
          ...(set.reps !== undefined ? { reps: set.reps } : {}),
        },
      });
    });
  } else if (trackingType === 'duration') {
    action = 'increase_time';
    reason = 'Add 5 seconds to your last time.';
    latest.sets.forEach((set, setIndex) => {
      if (set.durationSeconds !== undefined) {
        patches.push({ setIndex, values: { durationSeconds: set.durationSeconds + 5 } });
      }
    });
  } else if (trackingType === 'distance') {
    action = 'increase_distance';
    reason = 'Try about 5% more distance.';
    latest.sets.forEach((set, setIndex) => {
      if (set.distanceMeters !== undefined) {
        patches.push({
          setIndex,
          values: { distanceMeters: Math.round(set.distanceMeters * 1.05) },
        });
      }
    });
  } else {
    const maxReps = Number(targetMaxReps) || 12;
    const minReps = Number(targetMinReps) || 8;
    const allSetsAtTop = latest.sets.length === plannedSets
      && latest.sets.every((set) => set.reps >= maxReps);
    const sameWeight = latest.sets.every(
      (set) => set.weightKg !== undefined && set.weightKg === latest.sets[0].weightKg
    );

    if (allSetsAtTop && isBodyweight && plannedSets < 100) {
      action = 'add_set';
      reason = 'You reached the top of the rep range on every set; add one bodyweight set.';
      addSet = true;
      patches.push({ setIndex: plannedSets, values: { reps: minReps } });
    } else if (allSetsAtTop && sameWeight && !isStale) {
      action = 'increase_weight';
      reason = 'All planned sets reached the top of the rep range at the same weight.';
      const weightKg = nextWeightKg({
        weightKg: latest.sets[0].weightKg,
        weightUnit,
        step: weightStep,
        equipment: exercise.equipment,
      });
      for (let setIndex = 0; setIndex < plannedSets; setIndex += 1) {
        patches.push({ setIndex, values: { weightKg, reps: minReps } });
      }
    } else {
      action = 'increase_reps';
      reason = 'Keep the weight and add one rep to your weakest set.';
      const weakestSetIndex = latest.sets.reduce(
        (weakest, set, index, sets) => (
          set.reps < sets[weakest].reps ? index : weakest
        ),
        0
      );
      const weakestSet = latest.sets[weakestSetIndex];
      patches.push({
        setIndex: Math.min(weakestSetIndex, Math.max(0, plannedSets - 1)),
        values: {
          reps: (weakestSet.reps || 0) + 1,
          ...(weakestSet.weightKg !== undefined ? { weightKg: weakestSet.weightKg } : {}),
        },
      });
    }
  }

  return {
    history,
    lastPerformance,
    suggestion: patches.length ? { action, reason, patches, addSet } : null,
  };
};

export const getImprovedExerciseNames = (session, historyByExercise) => (
  (session.sessionExercises || []).filter((exercise) => {
    const completedSets = (exercise.sets || []).filter((set) => set.completed);
    if (!completedSets.length) return false;
    const history = historyByExercise(exercise);
    const previousBest = history[0]?.bestSet;
    if (!previousBest) return true;
    const trackingType = exercise.trackingType || 'reps';
    return getBestSet(completedSets, trackingType)
      && bestSetValue(getBestSet(completedSets, trackingType), trackingType)
        > bestSetValue(previousBest, trackingType);
  }).map((exercise) => exercise.exerciseName)
);

export const formatProgressionValue = (set, trackingType, weightUnit = 'kg') => {
  if (!set) return '—';
  if (trackingType === 'duration') return `${set.durationSeconds || 0} sec`;
  if (trackingType === 'distance') return `${set.distanceMeters || 0} m`;
  const values = [];
  if (set.weightKg !== undefined) {
    const weight = weightUnit === 'lbs' ? set.weightKg * LBS_PER_KG : set.weightKg;
    values.push(`${roundDisplayWeight(weight, weightUnit)} ${weightUnit}`);
  }
  if (set.reps !== undefined) values.push(`${set.reps} reps`);
  return values.join(' × ') || '—';
};
