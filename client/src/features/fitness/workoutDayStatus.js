const getDateKeyInTimeZone = (value, timeZone) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const hasCompletedWorkoutToday = ({
  sessions = [],
  legacyWorkouts = [],
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  now = new Date(),
}) => {
  const today = getDateKeyInTimeZone(now, timeZone);
  if (!today) return false;

  return sessions.some((session) => (
    session.status === 'completed'
    && getDateKeyInTimeZone(session.endedAt || session.startedAt, timeZone) === today
  )) || legacyWorkouts.some((workout) => (
    getDateKeyInTimeZone(workout.workoutDate, timeZone) === today
  ));
};
