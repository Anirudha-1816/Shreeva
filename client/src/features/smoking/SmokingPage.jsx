import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { smokingApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import { HoldButton } from '../../motion/HoldButton';
import { ProgressButton } from '../../motion/ProgressButton';
import { getDailyTargetStatus } from './dailyTargetStatus';
import { formatCurrency } from '../../utils/formatCurrency';

export default function SmokingPage() {
  const queryClient = useQueryClient();
  const [initMode, setInitMode] = useState('reduce');
  const [baseline, setBaseline] = useState(10);
  const [dailyTarget, setDailyTarget] = useState(5);
  const [packPrice, setPackPrice] = useState(200);
  const [cigsPerPack, setCigsPerPack] = useState(20);
  const [cravingNotes, setCravingNotes] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['smoking', 'profile'],
    queryFn: ({ signal }) => smokingApi.getProfile({ signal }),
    retry: false,
  });
  const statsQuery = useQuery({
    queryKey: ['smoking', 'stats'],
    queryFn: ({ signal }) => smokingApi.getStats({ signal }),
    enabled: Boolean(profileQuery.data),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['smoking'] });
  const initMutation = useMutation({
    mutationFn: (data) => smokingApi.initProfile(data.mode, data.options),
    onSuccess: invalidate,
  });
  const logCigaretteMutation = useMutation({
    mutationFn: () => smokingApi.logCigarette({ count: 1 }),
    onSuccess: invalidate,
  });
  const logCravingMutation = useMutation({
    mutationFn: (resisted) => smokingApi.logCraving({ resisted, notes: cravingNotes }),
    onSuccess: () => {
      invalidate();
      setCravingNotes('');
    },
  });
  const resetMutation = useMutation({
    mutationFn: smokingApi.resetProgress,
    onSuccess: () => {
      invalidate();
      setConfirmReset(false);
    },
  });

  if (profileQuery.isLoading) {
    return <QueryLoading label="Loading smoking profile" onRetry={() => profileQuery.refetch()} />;
  }
  if (profileQuery.error && profileQuery.error.response?.status !== 404) {
    return (
      <div className="py-8 text-center text-sm text-[var(--color-danger)]">
        {getApiErrorMessage(profileQuery.error, 'Could not load your smoking profile.')}{' '}
        <button type="button" className="underline" onClick={() => profileQuery.refetch()}>Retry</button>
      </div>
    );
  }

  const profile = profileQuery.data;
  if (!profile) {
    return (
      <div className="mx-auto max-w-[800px] space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Smoking Tracker</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Set up a reduce or quit plan</p>
        </header>
        {initMutation.error && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(initMutation.error, 'Could not set up smoking tracking.')}</p>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            initMutation.mutate({
              mode: initMode,
              options: {
                baselineCigarettesPerDay: Number(baseline),
                dailyTarget: Number(dailyTarget),
                packPrice: Number(packPrice),
                cigarettesPerPack: Number(cigsPerPack),
              },
            });
          }}
          className="grid gap-4 rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5 md:grid-cols-2"
        >
          <label className="text-xs text-[var(--color-muted)] md:col-span-2">
            Goal mode
            <select value={initMode} onChange={(event) => setInitMode(event.target.value)} className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] sm:text-sm">
              <option value="reduce">Reduce consumption</option>
              <option value="quit">Quit smoking</option>
            </select>
          </label>
          {[
            ['Baseline cigarettes per day', baseline, setBaseline],
            ['Daily target cigarettes', dailyTarget, setDailyTarget],
            ['Pack price (₹)', packPrice, setPackPrice],
            ['Cigarettes per pack', cigsPerPack, setCigsPerPack],
          ].map(([label, value, setter]) => (
            <label key={label} className="text-xs text-[var(--color-muted)]">
              {label}
              <input type="number" min="0" value={value} onChange={(event) => setter(event.target.value)} required className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] sm:text-sm" />
            </label>
          ))}
          <div className="flex justify-end md:col-span-2">
            <ProgressButton type="submit" pending={initMutation.isPending}>Start tracking</ProgressButton>
          </div>
        </form>
      </div>
    );
  }

  if (statsQuery.isPending) return <QueryLoading label="Loading smoking statistics" onRetry={() => statsQuery.refetch()} />;
  if (statsQuery.error) {
    return (
      <div className="py-8 text-center text-sm text-[var(--color-danger)]">
        {getApiErrorMessage(statsQuery.error, 'Could not load smoking statistics.')}{' '}
        <button type="button" className="underline" onClick={() => statsQuery.refetch()}>Retry</button>
      </div>
    );
  }

  const stats = statsQuery.data || {};
  const todayCount = stats.today?.count || 0;
  const target = stats.profile?.dailyTarget || 0;
  const moneySaved = stats.moneySaved || 0;
  const streak = stats.streak || 0;
  const targetStatus = getDailyTargetStatus(todayCount, target);
  const actionError = logCigaretteMutation.error || logCravingMutation.error || resetMutation.error;
  const statCards = [
    ['Today', `${todayCount} / ${target}`],
    ['Smoke-free streak', `${streak} days`],
    ['Money saved', formatCurrency(moneySaved)],
    ['Status', targetStatus.exceeded ? 'Over target' : 'Within target'],
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Smoking Tracker</h1>
          <p className="mt-1 text-sm capitalize text-[var(--color-muted)]">Mode: {profile.mode}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>Reset progress</Button>
      </header>

      {actionError && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(actionError, 'Could not update smoking data.')}</p>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {statCards.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3 text-center sm:p-4">
            <div className="text-xs text-[var(--color-muted)]">{label}</div>
            <div className="mt-2 break-words text-lg font-semibold text-[var(--color-text)] sm:text-xl">{value}</div>
          </div>
        ))}
      </section>

      {(targetStatus.reached || targetStatus.exceeded) && (
        <div
          role={targetStatus.exceeded ? 'alert' : 'status'}
          className="rounded-[var(--radius-control)] border border-[var(--color-line)] p-4"
        >
          <p className="font-semibold text-[var(--color-text)]">
            {targetStatus.exceeded ? 'You’re over today’s target' : 'You’ve reached today’s target'}
          </p>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {targetStatus.exceeded
              ? `You’ve logged ${todayCount} cigarettes against your target of ${target}. Pause before your next one—one difficult day doesn’t erase your progress.`
              : `You’ve reached your target of ${target} cigarettes today. If a craving comes up, try the “Resisted” action.`}
          </p>
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Log cigarette</h2>
          <p className="mt-1 text-xs text-[var(--color-muted)]">Record one cigarette</p>
          <HoldButton
            onConfirm={() => logCigaretteMutation.mutate()}
            disabled={logCigaretteMutation.isPending}
            pending={logCigaretteMutation.isPending}
            pendingText="Logging…"
            label="Hold to log cigarette"
            ariaLabel="Press and hold to log one cigarette"
            className="mt-4 w-full border-[var(--color-danger)] text-[var(--color-danger)]"
          />
        </div>
        <div className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Resist a craving</h2>
          <input
            type="text"
            value={cravingNotes}
            onChange={(event) => setCravingNotes(event.target.value)}
            placeholder="Craving note (optional)"
            className="mt-3 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] sm:text-sm"
          />
          <div className="mt-3 flex gap-2">
            <Button
              type="button"
              className="flex-1"
              pending={logCravingMutation.isPending && logCravingMutation.variables === true}
              pendingText="Saving…"
              disabled={logCravingMutation.isPending}
              onClick={() => logCravingMutation.mutate(true)}
            >
              Resisted
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              pending={logCravingMutation.isPending && logCravingMutation.variables === false}
              pendingText="Saving…"
              disabled={logCravingMutation.isPending}
              onClick={() => logCravingMutation.mutate(false)}
            >
              Gave in
            </Button>
          </div>
        </div>
      </section>

      <ConfirmModal
        isOpen={confirmReset}
        title="Reset smoking progress?"
        message="This will remove your smoking profile and logs. This action cannot be undone."
        confirmText="Reset Progress"
        loadingText="Resetting..."
        onConfirm={() => resetMutation.mutate()}
        onCancel={() => setConfirmReset(false)}
        loading={resetMutation.isPending}
      />
    </div>
  );
}
