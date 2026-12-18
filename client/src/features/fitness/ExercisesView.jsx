import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { Card } from '../../Components/Card';
import { EmptyState } from '../../Components/EmptyState';
import { Input } from '../../Components/Input';

const LBS_PER_KG = 2.20462;

const buildExerciseHistory = (sessions, workouts) => {
  const historyByName = new Map();
  const sessionIds = new Set(sessions.map((session) => session.sessionId));
  const append = (name, entry) => {
    const key = String(name || '').toLowerCase();
    if (!key) return;
    if (!historyByName.has(key)) historyByName.set(key, []);
    historyByName.get(key).push(entry);
  };

  sessions
    .filter((session) => session.status === 'completed')
    .forEach((session) => {
      (session.sessionExercises || []).forEach((exercise) => {
        append(exercise.exerciseName, {
          date: session.endedAt || session.startedAt,
          sets: (exercise.sets || []).filter((set) => set.completed),
          weightUnit: 'kg',
        });
      });
    });

  workouts
    .filter((workout) => !workout.sessionId || !sessionIds.has(workout.sessionId))
    .forEach((workout) => {
      append(workout.exerciseName, {
        date: workout.workoutDate,
        sets: (workout.sets || []).map((set) => ({
          ...set,
          weightKg: set.weight === undefined
            ? undefined
            : workout.weightUnit === 'lbs' ? set.weight / LBS_PER_KG : set.weight,
        })),
        weightUnit: 'kg',
      });
    });

  for (const entries of historyByName.values()) {
    entries.sort((first, second) => new Date(second.date) - new Date(first.date));
  }
  return historyByName;
};

const getBestSet = (entries) => {
  const sets = entries.flatMap((entry) => entry.sets.map((set) => ({
    ...set,
    date: entry.date,
  })));
  if (!sets.length) return null;
  return sets.reduce((best, set) => {
    const score = (set.weightKg || 0) * (set.reps || 0);
    const bestScore = (best.weightKg || 0) * (best.reps || 0);
    return score > bestScore ? set : best;
  });
};

const formatSet = (set, units) => {
  if (set.durationSeconds !== undefined) return `${set.durationSeconds} sec`;
  if (set.distanceMeters !== undefined) return `${set.distanceMeters} m`;
  const weight = set.weightKg === undefined
    ? null
    : units === 'imperial'
      ? `${Number((set.weightKg * LBS_PER_KG).toFixed(1))} lb`
      : `${Number(set.weightKg.toFixed(1))} kg`;
  return [weight, set.reps === undefined ? null : `${set.reps} reps`]
    .filter(Boolean)
    .join(' × ') || 'No set values';
};

export default function ExercisesView({ units = 'metric', onAddToWorkout }) {
  const [search, setSearch] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [selectedId, setSelectedId] = useState('');
  const exercisesQuery = useQuery({
    queryKey: ['fitness', 'exercises'],
    queryFn: ({ signal }) => fitnessApi.getExercises({ signal }),
  });
  const sessionsQuery = useQuery({
    queryKey: ['fitness', 'sessions', 'history', 0],
    queryFn: ({ signal }) => fitnessApi.getWorkoutSessions(0, { signal }),
  });
  const workoutsQuery = useQuery({
    queryKey: ['fitness', 'workouts', 'all'],
    queryFn: ({ signal }) => fitnessApi.getWorkoutHistory(0, { signal }),
  });
  const exercises = exercisesQuery.data || [];
  const exerciseHistory = useMemo(
    () => buildExerciseHistory(sessionsQuery.data || [], workoutsQuery.data || []),
    [sessionsQuery.data, workoutsQuery.data]
  );
  const visibleExercises = useMemo(() => (
    exercises
      .filter((exercise) => (
        exercise.name.toLowerCase().includes(search.trim().toLowerCase())
        && (muscleGroup === 'all' || exercise.muscleGroup === muscleGroup)
        && (equipment === 'all' || exercise.equipment === equipment)
      ))
      .sort((first, second) => {
        const firstRecent = exerciseHistory.has(first.name.toLowerCase());
        const secondRecent = exerciseHistory.has(second.name.toLowerCase());
        return Number(secondRecent) - Number(firstRecent)
          || first.name.localeCompare(second.name);
      })
  ), [equipment, exerciseHistory, exercises, muscleGroup, search]);
  const selectedExercise = exercises.find((exercise) => exercise._id === selectedId);
  const selectedHistory = selectedExercise
    ? exerciseHistory.get(selectedExercise.name.toLowerCase()) || []
    : [];
  const bestSet = getBestSet(selectedHistory);
  const historyError = exercisesQuery.error || sessionsQuery.error || workoutsQuery.error;

  if (historyError) {
    return (
      <div role="alert" className="space-y-2 text-sm text-[var(--color-danger)]">
        <p>{getApiErrorMessage(historyError, 'Could not load the exercise library or your workout history.')}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            void exercisesQuery.refetch();
            void sessionsQuery.refetch();
            void workoutsQuery.refetch();
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (exercisesQuery.isPending) {
    return <p role="status" className="py-8 text-center text-sm text-[var(--color-muted)]">Loading exercises…</p>;
  }

  if (!exercises.length) {
    return (
      <EmptyState
        title="No exercises found"
        description="The exercise library is empty right now."
      />
    );
  }

  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Input
          label="Search exercises"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name"
        />
        <Input
          as="select"
          label="Muscle group"
          value={muscleGroup}
          onChange={(event) => setMuscleGroup(event.target.value)}
        >
          <option value="all">All groups</option>
          {['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio', 'full_body'].map((group) => (
            <option key={group} value={group}>{group.replace('_', ' ')}</option>
          ))}
        </Input>
        <Input
          as="select"
          label="Equipment"
          value={equipment}
          onChange={(event) => setEquipment(event.target.value)}
        >
          <option value="all">All equipment</option>
          {['barbell', 'dumbbell', 'kettlebell', 'bodyweight', 'machine', 'resistance_band', 'none'].map((item) => (
            <option key={item} value={item}>{item.replace('_', ' ')}</option>
          ))}
        </Input>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
        <div className="space-y-2">
          {visibleExercises.length ? visibleExercises.map((exercise) => (
            <button
              type="button"
              key={exercise._id}
              aria-pressed={selectedId === exercise._id}
              className={`w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${
                selectedId === exercise._id
                  ? 'border-[var(--color-accent)] bg-[var(--color-surface-2)]'
                  : 'border-[var(--color-line)] hover:bg-[var(--color-surface-2)]'
              }`}
              onClick={() => setSelectedId(exercise._id)}
            >
              <span className="block font-medium text-white">{exercise.name}</span>
              <span className="mt-1 block text-xs capitalize text-[var(--color-muted)]">
                {exercise.muscleGroup.replace('_', ' ')} · {exercise.equipment.replace('_', ' ')}
              </span>
            </button>
          )) : (
            <EmptyState title="No matches" description="Try changing the search or filters." />
          )}
        </div>

        <Card className="space-y-4 p-4">
          {selectedExercise ? (
            <>
              <div>
                <h2 className="text-lg font-semibold text-white">{selectedExercise.name}</h2>
                <p className="mt-1 text-sm capitalize text-[var(--color-muted)]">
                  {selectedExercise.muscleGroup.replace('_', ' ')} · {selectedExercise.equipment.replace('_', ' ')}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Best logged set</h3>
                <p className="mt-1 text-sm text-white">
                  {bestSet ? formatSet(bestSet, units) : 'No completed history for this exercise yet.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Recent sessions</h3>
                {selectedHistory.length ? (
                  <ul className="mt-2 space-y-2">
                    {selectedHistory.slice(0, 5).map((entry, index) => (
                      <li key={`${entry.date}-${index}`} className="border-t border-[var(--color-line)] pt-2">
                        <p className="text-xs text-[var(--color-muted)]">
                          {new Date(entry.date).toLocaleDateString()}
                        </p>
                        <p className="mt-1 text-sm text-white">
                          {entry.sets.map((set) => formatSet(set, units)).join(', ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-[var(--color-muted)]">No sessions recorded yet.</p>
                )}
              </div>
              <Button type="button" variant="secondary" onClick={() => onAddToWorkout(selectedExercise._id)}>
                Add to workout
              </Button>
            </>
          ) : (
            <p className="text-sm text-[var(--color-muted)]">Choose an exercise to see its details and history.</p>
          )}
        </Card>
      </div>
      <p className="text-xs text-[var(--color-muted)]">
        Custom exercises are not listed here because the current API does not provide a custom-exercise list.
      </p>
    </section>
  );
}
