import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { QueryLoading } from '../../Components/QueryLoading';

const dateKey = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const startOfDay = (date) => {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
};

export default function WorkoutTodaySummary({ units = 'metric' }) {
  const sessionsQuery = useQuery({
    queryKey: ['fitness', 'sessions', 'history', 0],
    queryFn: ({ signal }) => fitnessApi.getWorkoutSessions(0, { signal }),
  });
  const workoutsQuery = useQuery({
    queryKey: ['fitness', 'workouts', 'all'],
    queryFn: ({ signal }) => fitnessApi.getWorkoutHistory(0, { signal }),
  });

  const summary = useMemo(() => {
    const sessions = (sessionsQuery.data || []).filter(
      (session) => session.status === 'completed'
    );
    const sessionIds = new Set(sessions.map((session) => session.sessionId));
    const legacy = (workoutsQuery.data || []).filter(
      (workout) => !workout.sessionId || !sessionIds.has(workout.sessionId)
    );
    const workoutDates = [
      ...sessions.map((session) => session.endedAt || session.startedAt),
      ...legacy.map((workout) => workout.workoutDate),
    ].filter(Boolean);
    const lastWorkout = workoutDates
      .map((date) => new Date(date))
      .sort((first, second) => second - first)[0];

    const today = startOfDay(new Date());
    const firstDay = new Date(today);
    firstDay.setDate(today.getDate() - today.getDay());
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const isInWeek = (value) => {
      const date = new Date(value);
      return date >= firstDay && date < tomorrow;
    };
    const weekSessions = sessions.filter((session) => (
      isInWeek(session.endedAt || session.startedAt)
    ));
    const weekLegacy = legacy.filter((workout) => isInWeek(workout.workoutDate));

    const volumeKg = weekSessions.reduce((total, session) => (
      total + (session.sessionExercises || []).reduce((exerciseTotal, exercise) => (
        exerciseTotal + (exercise.sets || []).reduce((setTotal, set) => (
          setTotal + (set.completed ? (set.weightKg || 0) * (set.reps || 0) : 0)
        ), 0)
      ), 0)
    ), 0) + weekLegacy.reduce((total, workout) => (
      total + (workout.sets || []).reduce((setTotal, set) => {
        const weightKg = set.weight === undefined
          ? 0
          : workout.weightUnit === 'lbs' ? set.weight / 2.20462 : set.weight;
        return setTotal + weightKg * (set.reps || 0);
      }, 0)
    ), 0);

    const dayItems = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(firstDay.getDate() + index);
      const key = dateKey(date);
      const isToday = key === dateKey(today);
      const completed = date <= today && (sessions.some((session) => (
        dateKey(session.endedAt || session.startedAt) === key
      )) || legacy.some((workout) => dateKey(workout.workoutDate) === key));
      return { key, date, completed, isToday };
    });

    return {
      lastWorkout,
      volumeKg,
      dayItems,
      completedDays: dayItems.filter((day) => day.completed).length,
    };
  }, [sessionsQuery.data, workoutsQuery.data]);

  if (sessionsQuery.isPending || workoutsQuery.isPending) {
    return (
      <Card className="p-4">
        <QueryLoading
          label="Loading this week’s workout summary"
          onRetry={() => {
            void sessionsQuery.refetch();
            void workoutsQuery.refetch();
          }}
        />
      </Card>
    );
  }

  if (sessionsQuery.error || workoutsQuery.error) {
    const error = sessionsQuery.error || workoutsQuery.error;
    return (
      <Card className="p-4">
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(error, 'Could not load this week’s workout summary.')}
        </p>
        <button
          type="button"
          className="mt-2 text-sm text-[var(--color-muted)] underline"
          onClick={() => {
            void sessionsQuery.refetch();
            void workoutsQuery.refetch();
          }}
        >
          Try again
        </button>
      </Card>
    );
  }

  const displayedVolume = units === 'imperial' ? summary.volumeKg * 2.20462 : summary.volumeKg;
  const displayUnit = units === 'imperial' ? 'lb' : 'kg';

  return (
    <section className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-[var(--color-muted)]">Days in Motion</p>
          <p className="mt-1 text-xl font-semibold text-white">{summary.completedDays} / 7</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--color-muted)]">Last workout</p>
          <p className="mt-1 text-sm font-medium text-white">
            {summary.lastWorkout ? summary.lastWorkout.toLocaleDateString() : 'No workout logged'}
          </p>
        </Card>
       
      </div>
      <Card className="p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium text-white">This week !</h2>
          <span className="text-xs text-[var(--color-muted)]">
            {summary.completedDays} completed {summary.completedDays === 1 ? 'day' : 'days'}
          </span>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-2">
          {summary.dayItems.map((day) => (
            <li key={day.key} className="text-center">
              <span className="block text-[10px] uppercase text-[var(--color-muted)]">
                <span
                  aria-current={day.isToday ? 'date' : undefined}
                  className={day.isToday ? 'font-bold text-[var(--color-accent)]' : ''}
                >
                  {day.date.toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
              </span>
              
              <span
                aria-label={`${day.date.toLocaleDateString()}: ${day.isToday ? 'today, ' : ''}${day.completed ? 'workout logged' : 'no workout logged'}`}
                title={day.date.toLocaleDateString()}
                className={`mx-auto mt-1 block h-3 w-3 rounded-full border ${
                  day.completed
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]'
                    : 'border-[var(--color-line)] bg-transparent'
                } ${day.isToday ? 'ring-2 ring-[var(--color-warning)] ring-offset-1 ring-offset-[var(--color-surface)]' : ''}`}
              />
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
