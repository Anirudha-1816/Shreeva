const STORAGE_PREFIX = 'sheeva-fitness-progression-v1';

export const getExercisePreferenceKey = (exercise) => (
  exercise.customExerciseId
    ? `custom:${exercise.customExerciseId}`
    : exercise.exerciseId
      ? `library:${exercise.exerciseId}`
      : `name:${String(exercise.exerciseName || exercise.name || '').trim().toLowerCase()}`
);

const storageKey = (ownerId) => `${STORAGE_PREFIX}:${ownerId}`;

export const loadProgressionPreferences = (ownerId) => {
  if (!ownerId) return { enabled: true, weightSteps: {} };
  if (!globalThis.localStorage) {
    throw new Error('Progression preferences cannot be loaded because local storage is unavailable.');
  }
  const saved = globalThis.localStorage.getItem(storageKey(ownerId));
  if (!saved) return { enabled: true, weightSteps: {} };

  let parsed;
  try {
    parsed = JSON.parse(saved);
  } catch {
    throw new Error('Saved progression preferences are invalid. Clear this browser’s local storage to reset them.');
  }
  if (
    !parsed
    || typeof parsed !== 'object'
    || typeof parsed.enabled !== 'boolean'
    || !parsed.weightSteps
    || typeof parsed.weightSteps !== 'object'
    || Array.isArray(parsed.weightSteps)
  ) {
    throw new Error('Saved progression preferences have an unsupported format.');
  }
  const validWeightSteps = Object.values(parsed.weightSteps).every((step) => (
    step
    && Number.isFinite(step.value)
    && step.value > 0
    && ['kg', 'lbs'].includes(step.unit)
  ));
  if (!validWeightSteps) {
    throw new Error('Saved exercise weight steps are invalid. Update or reset the progression preferences.');
  }
  return parsed;
};

export const saveProgressionPreferences = (ownerId, preferences) => {
  if (!ownerId) throw new Error('A signed-in user is required to save progression preferences.');
  if (!globalThis.localStorage) {
    throw new Error('Progression preferences cannot be saved because local storage is unavailable.');
  }
  globalThis.localStorage.setItem(storageKey(ownerId), JSON.stringify(preferences));
};
