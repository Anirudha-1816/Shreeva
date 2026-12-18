import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, tasksApi, habitsApi, fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { ProgressBar } from '../../Components/ProgressBar';
import { formatCurrency } from '../../utils/formatCurrency';

function AnimatedNumber({ value, format, reduceMotion }) {
  const numericValue = Number(value);
  const target = Number.isFinite(numericValue) ? numericValue : 0;
  const spring = useSpring(0, { stiffness: 110, damping: 22 });
  const display = useTransform(spring, (latest) => (
    format ? format(latest) : Math.round(latest).toLocaleString()
  ));

  useEffect(() => {
    if (reduceMotion) {
      spring.jump(target);
      return;
    }
    spring.set(target);
  }, [reduceMotion, spring, target]);

  return <motion.span>{display}</motion.span>;
}

export default function Dashboard() {
  const prefersReducedMotion = useReducedMotion();
  const { data, isPending: summaryPending, error: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => dashboardApi.getSummary({ signal }),
  });

  const {
    data: tasks = [],
    isPending: tasksPending,
    error: tasksError,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ['tasks', 'today'],
    queryFn: ({ signal }) => tasksApi.getToday({}, { signal }),
  });

  const {
    data: habits = [],
    isPending: habitsPending,
    error: habitsError,
    refetch: refetchHabits,
  } = useQuery({
    queryKey: ['habits'],
    queryFn: ({ signal }) => habitsApi.getAll({ signal }),
  });

  const {
    data: activeWorkout,
    isPending: workoutPending,
    error: workoutError,
    refetch: refetchWorkout,
  } = useQuery({
    queryKey: ['fitness', 'sessions', 'active'],
    queryFn: ({ signal }) => fitnessApi.getActiveWorkoutSession({ signal }),
    retry: false,
  });

  if (summaryPending) {
    return (
      <div className="min-h-[50dvh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (summaryError || !data) {
    return (
      <div className="text-center py-8 text-[var(--color-danger)]">
        <p>{getApiErrorMessage(summaryError, 'Could not load your dashboard.')}</p>
        <button className="mt-2 underline" onClick={() => refetchSummary()}>Retry</button>
      </div>
    );
  }

  const todaysXp = data.xp?.todaysXp ?? 0;
  const remainingXp = data.xp?.remainingXpToday ?? 0;
  const dailyXpLimit = todaysXp + remainingXp || 1;
  const tasksCompleted = data.tasks?.completed ?? 0;
  const tasksTotal = data.tasks?.total ?? 0;
  const habitsCompleted = data.habits?.completed ?? 0;
  const habitsTotal = data.habits?.total ?? 0;
  const motionDuration = prefersReducedMotion ? 0 : 0.22;

  return (
    <div className="app-dashboard space-y-6">
      <header className="app-dashboard-header">
        <div className="app-dashboard-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13h6V4H4v9Zm10 7h6V11h-6v9ZM4 20h6v-3H4v3Zm10-13h6V4h-6v3Z" />
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">A clear view of your day and progress</p>
        </div>
      </header>

      {workoutPending && (
        <Card className="app-dashboard-card p-4">
          <p role="status" className="text-sm text-[var(--color-muted)]">
            Checking for a workout in progress…
          </p>
        </Card>
      )}
      {workoutError && (
        <Card className="app-dashboard-card p-4">
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(workoutError, 'Could not check your workout status.')}
            <button type="button" className="ml-2 underline" onClick={() => refetchWorkout()}>
              Try again
            </button>
          </p>
        </Card>
      )}
      {activeWorkout && (
        <Card className="app-dashboard-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="font-semibold text-white">Workout in progress</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {activeWorkout.planNameSnapshot || 'Your workout is saved. Continue when you’re ready.'}
            </p>
          </div>
          <Link
            to="/app/fitness"
            className="rounded-md border border-[var(--color-line)] px-3 py-2 text-sm text-white hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
          >
            Resume workout
          </Link>
        </Card>
      )}

      <Card className="app-dashboard-card p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">Daily experience</div>
            <div className="mt-1 text-2xl font-semibold text-white">
              <AnimatedNumber value={todaysXp} reduceMotion={prefersReducedMotion} /> <span className="text-[var(--color-muted)]">/ {dailyXpLimit} XP</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--color-muted)]">Current level</div>
            <div className="mt-1 font-semibold text-[var(--color-accent)]">
              Level {data.xp?.level ?? 0}{data.xp?.rank ? ` · ${data.xp.rank}` : ''}
            </div>
          </div>
        </div>
        <ProgressBar value={todaysXp} max={dailyXpLimit} className="app-dashboard-progress" />
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-[var(--color-muted)]">
          <span><AnimatedNumber value={data.xp?.totalXp ?? 0} reduceMotion={prefersReducedMotion} /> XP earned overall</span>
          <span>{remainingXp} XP available today</span>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card className="app-dashboard-card p-4">
          <div className="text-2xl font-semibold text-white">
            <AnimatedNumber value={tasksCompleted} reduceMotion={prefersReducedMotion} /> <span className="text-base font-normal text-[var(--color-muted)]">/ {tasksTotal}</span>
          </div>
          <div className="mt-2 text-xs text-[var(--color-muted)]">Tasks completed today</div>
        </Card>
        <Card className="app-dashboard-card p-4">
          <div className="text-2xl font-semibold text-white">
            <AnimatedNumber value={habitsCompleted} reduceMotion={prefersReducedMotion} /> <span className="text-base font-normal text-[var(--color-muted)]">/ {habitsTotal}</span>
          </div>
          <div className="mt-2 text-xs text-[var(--color-muted)]">Habits logged today</div>
        </Card>
        <Card className="app-dashboard-card p-4">
          <div className="text-2xl font-semibold text-white">
            <AnimatedNumber
              value={data.spentToday}
              format={(amount) => formatCurrency(amount, data.currency)}
              reduceMotion={prefersReducedMotion}
            />
          </div>
          <div className="mt-2 text-xs text-[var(--color-muted)]">Spent today</div>
        </Card>
        <Card className="app-dashboard-card p-4">
          <div className="text-2xl font-semibold text-white">
            {data.latestSleep ? `${data.latestSleep.duration}h` : '—'}
          </div>
          <div className="mt-2 text-xs text-[var(--color-muted)]">
            {data.latestSleep ? 'Most recent sleep' : 'No sleep logged'}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="app-dashboard-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-white">Today&apos;s tasks</h2>
              <p className="mt-1 text-xs text-[var(--color-muted)]">{tasks.length} on your list</p>
            </div>
            <Link to="/app/tasks" className="rounded px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-white focus-visible:outline">
              View tasks
            </Link>
          </div>
          <div className="space-y-1">
            {tasksError ? (
              <p className="py-4 text-xs text-[var(--color-danger)]">{getApiErrorMessage(tasksError, 'Could not load tasks.')} <button className="underline" onClick={() => refetchTasks()}>Retry</button></p>
            ) : tasksPending ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">Loading tasks...</p>
            ) : tasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">No tasks set for today</p>
            ) : (
              <AnimatePresence>
                {tasks.map((task, index) => (
                  <motion.div
                    layout
                    key={task._id}
                    className="app-dashboard-list-item flex items-center justify-between gap-3 overflow-hidden rounded-md px-2.5 py-2"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 7 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: motionDuration, delay: prefersReducedMotion ? 0 : index * 0.035 }}
                  >
                    <span className={`min-w-0 truncate text-sm ${task.status === 'done' ? 'line-through text-[var(--color-muted)]' : 'text-white'}`}>{task.title}</span>
                    <span className={`shrink-0 rounded px-2 py-1 text-[11px] ${task.status === 'done' ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]' : 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'}`}>
                      {task.status}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </Card>

        <Card className="app-dashboard-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-white">Your habits</h2>
              <p className="mt-1 text-xs text-[var(--color-muted)]">{habits.length} active</p>
            </div>
            <Link to="/app/habits" className="rounded px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-white focus-visible:outline">
              View habits
            </Link>
          </div>
          <div className="space-y-1">
            {habitsError ? (
              <p className="py-4 text-xs text-[var(--color-danger)]">{getApiErrorMessage(habitsError, 'Could not load habits.')} <button className="underline" onClick={() => refetchHabits()}>Retry</button></p>
            ) : habitsPending ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">Loading habits...</p>
            ) : habits.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">No habits set up</p>
            ) : (
              <AnimatePresence>
                {habits.slice(0, 5).map((habit, index) => (
                  <motion.div
                    layout
                    key={habit._id}
                    className="app-dashboard-list-item flex items-center justify-between gap-3 overflow-hidden rounded-md px-2.5 py-2"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 7 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: motionDuration, delay: prefersReducedMotion ? 0 : index * 0.035 }}
                  >
                    <span className="min-w-0 truncate text-sm text-white">{habit.name}</span>
                    <span className="shrink-0 text-xs font-medium text-[var(--color-accent)]">
                      {habit.streak || 0} day streak
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}