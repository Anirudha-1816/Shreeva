import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, fitnessApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { ActionMenu } from '../../Components/Notion/ActionMenu';

const DashboardAnalyticsCharts = lazy(() => import('./DashboardAnalyticsCharts'));

const ranges = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '1y', label: '1 year' },
];

function AnalyticsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2" aria-label="Loading analytics">
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index} className="app-dashboard-card p-5">
          <div className="app-analytics-skeleton h-4 w-36 rounded" />
          <div className="app-analytics-skeleton mt-2 h-3 w-24 rounded" />
          <div className="app-analytics-skeleton mt-5 h-44 rounded" />
        </Card>
      ))}
    </div>
  );
}

function LevelProgress({ xp }) {
  const progress = Math.max(0, Math.min(100, Number(xp.level?.percent) || 0));
  return (
    <div className="app-dashboard-level">
      <div
        className="app-dashboard-level-ring"
        style={{ '--level-progress': `${progress}%` }}
        role="img"
        aria-label={`Level ${xp.level?.level || 0}, ${Math.round(progress)} percent to next level`}
      >
        <div className="app-dashboard-level-inner">
          <strong>{xp.level?.level || 0}</strong>
          <span>LEVEL</span>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--color-muted)]">
        {xp.level?.rank || 'Rookie'} · {xp.level?.xpIntoLevel || 0} / {xp.level?.xpForNextLevel || 0} XP
      </p>
    </div>
  );
}

function TodaySummary({ today, leaderboardEnabled }) {
  const xp = today.xp;
  const xpProgress = xp.dailyCap > 0
    ? Math.max(0, Math.min(100, (xp.earnedToday / xp.dailyCap) * 100))
    : 0;
  return (
    <Card className="app-dashboard-card app-dashboard-hero p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-accent)]">Today at a glance</p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--color-text)]">
            Daily progress
          </h2>
          <div className="app-dashboard-daily-xp mt-3">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-[var(--color-muted)]">Daily XP</span>
              <strong className="font-semibold text-[var(--color-text)]">{xp.earnedToday} / {xp.dailyCap} XP</strong>
            </div>
            <div
              className="app-dashboard-daily-xp-track"
              role="progressbar"
              aria-label="Daily XP progress"
              aria-valuenow={xp.earnedToday}
              aria-valuemin={0}
              aria-valuemax={xp.dailyCap}
            >
              <span style={{ width: `${xpProgress}%` }} />
            </div>
          </div>
          <div className="app-dashboard-summary-grid mt-5">
            {today.tasks && (
              <div className="app-dashboard-summary-item">
                <strong>{today.tasks.completed}<span> / {today.tasks.total}</span></strong>
                <span>Tasks completed</span>
              </div>
            )}
            {today.quests && (
              <div className="app-dashboard-summary-item">
                <strong>{today.quests.done}<span> / {today.quests.total}</span></strong>
                <span>Quests completed</span>
              </div>
            )}
            <div className="app-dashboard-summary-item">
              <strong>{today.streak}</strong>
              <span>Day streak</span>
            </div>
            {today.leaderboardRank != null && (
              <div className="app-dashboard-summary-item">
                <strong>#{today.leaderboardRank}</strong>
                <span>Leaderboard rank</span>
              </div>
            )}
          </div>
          {leaderboardEnabled && today.leaderboardRank == null && (
            <Link to="/app/leaderboard" className="mt-4 inline-flex text-xs text-[var(--color-muted)] underline underline-offset-2 hover:text-[var(--color-text)]">
              View leaderboard
            </Link>
          )}
        </div>
        <LevelProgress xp={xp} />
      </div>
    </Card>
  );
}

function RangeSelector({ value, onChange }) {
  const selectedRange = ranges.find((range) => range.value === value) || ranges[1];
  const CheckIcon = () => (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
      <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  const ChevronIcon = () => (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <ActionMenu
      align="right"
      triggerLabel="Date range"
      triggerClassName="app-dashboard-range-trigger"
      menuClassName="app-dashboard-range-menu"
      className="app-dashboard-range"
      trigger={(
        <>
          <span>{selectedRange.label}</span>
          <ChevronIcon />
        </>
      )}
      items={ranges.map((range) => ({
        id: range.value,
        label: range.label,
        icon: range.value === value ? <CheckIcon /> : <span aria-hidden="true" className="h-3.5 w-3.5" />,
        onSelect: () => onChange(range.value),
      }))}
    />
  );
}

export default function Dashboard() {
  const [range, setRange] = useState('30d');
  const {
    data,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', 'analytics', range],
    queryFn: ({ signal }) => dashboardApi.getAnalytics(range, { signal }),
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

  return (
    <div className="app-dashboard space-y-5">
      <header className="app-dashboard-header">
        <div className="app-dashboard-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13h6V4H4v9Zm10 7h6V11h-6v9ZM4 20h6v-3H4v3Zm10-13h6V4h-6v3Z" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">A clear view of your day and progress</p>
        </div>
        <RangeSelector value={range} onChange={setRange} />
      </header>

      {workoutPending && (
        <Card className="app-dashboard-card p-4">
          <p role="status" className="text-sm text-[var(--color-muted)]">Checking for a workout in progress…</p>
        </Card>
      )}
      {workoutError && (
        <Card className="app-dashboard-card p-4">
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(workoutError, 'Could not check your workout status.')}
            <button type="button" className="ml-2 underline" onClick={() => refetchWorkout()}>Try again</button>
          </p>
        </Card>
      )}
      {activeWorkout && (
        <Card className="app-dashboard-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="font-semibold text-[var(--color-text)]">Workout in progress</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {activeWorkout.planNameSnapshot || 'Your workout is saved. Continue when you’re ready.'}
            </p>
          </div>
          <Link to="/app/fitness" className="rounded-md border border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-hover)]">
            Resume workout
          </Link>
        </Card>
      )}

      {isPending ? (
        <>
          <Card className="app-dashboard-card p-6">
            <div className="app-analytics-skeleton h-4 w-36 rounded" />
            <div className="app-analytics-skeleton mt-5 h-28 rounded" />
          </Card>
          <AnalyticsSkeleton />
        </>
      ) : error || !data ? (
        <Card className="app-dashboard-card p-6 text-center">
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(error, 'Could not load dashboard analytics.')}
          </p>
          <button type="button" className="mt-3 rounded-md border border-[var(--color-line)] px-4 py-2 text-sm hover:bg-[var(--color-hover)]" onClick={() => refetch()}>
            Retry
          </button>
        </Card>
      ) : (
        <>
          <TodaySummary today={data.today} leaderboardEnabled={data.modules.leaderboard} />
          <Suspense fallback={<AnalyticsSkeleton />}>
            <DashboardAnalyticsCharts data={data} />
          </Suspense>
        </>
      )}
    </div>
  );
}
