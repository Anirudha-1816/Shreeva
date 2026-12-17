import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi, smokingApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';
import { ProgressBar } from '../../Components/ProgressBar';
import { formatCurrency } from '../../utils/formatCurrency';

export default function SmokingPage() {
  const queryClient = useQueryClient();
  const [showInit, setShowInit] = useState(false);
  const [initMode, setInitMode] = useState('reduce');
  const [baseline, setBaseline] = useState(10);
  const [dailyTarget, setDailyTarget] = useState(5);
  const [packPrice, setPackPrice] = useState(200);
  const [cigsPerPack, setCigsPerPack] = useState(20);
  const [confirmReset, setConfirmReset] = useState(false);

  const [cravingNotes, setCravingNotes] = useState('');

  const { data: profile, isLoading: profileLoading, error: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ['smoking', 'profile'],
    queryFn: ({ signal }) => smokingApi.getProfile({ signal }),
    retry: false,
  });

  const { data: stats, isPending: statsPending, error: statsError, refetch: refetchStats } = useQuery({
    queryKey: ['smoking', 'stats'],
    queryFn: ({ signal }) => smokingApi.getStats({ signal }),
    enabled: !!profile,
  });

  const { data: settings = { currency: 'INR' } } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
  });

  const initMutation = useMutation({
    mutationFn: (data) => smokingApi.initProfile(data.mode, data.options),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smoking'] });
      setShowInit(false);
    },
  });

  const logCigaretteMutation = useMutation({
    mutationFn: () => smokingApi.logCigarette({ count: 1 }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['smoking'] }),
  });

  const logCravingMutation = useMutation({
    mutationFn: (resisted) => smokingApi.logCraving({ resisted, notes: cravingNotes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smoking'] });
      setCravingNotes('');
    },
  });

  const resetMutation = useMutation({
    mutationFn: smokingApi.resetProgress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smoking'] });
      setConfirmReset(false);
    },
  });

  if (profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (profileError && profileError.response?.status !== 404) {
    return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(profileError, 'Could not load your smoking profile.')} <button className="underline" onClick={() => refetchProfile()}>Retry</button></div>;
  }

  if (!profile) {
    return (
      <div className="space-y-6 max-w-lg mx-auto py-12">
        <header className="text-center">
          <h1 className="text-2xl font-bold font-display text-white">Smoking Tracking</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Set up your profile to reduce or quit smoking</p>
        </header>

        <Card className="p-6">
          {initMutation.error && (
            <p role="alert" className="mb-4 text-sm text-[var(--color-danger)]">
              {initMutation.error.response?.data?.message || 'Could not set up smoking tracking'}
            </p>
          )}
          <form onSubmit={(e) => {
            e.preventDefault();
            initMutation.mutate({
              mode: initMode,
              options: {
                baselineCigarettesPerDay: Number(baseline),
                dailyTarget: Number(dailyTarget),
                packPrice: Number(packPrice),
                cigarettesPerPack: Number(cigsPerPack),
              },
            });
          }} className="space-y-4">
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Goal Mode</label>
              <select
                value={initMode}
                onChange={(e) => setInitMode(e.target.value)}
                className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white"
              >
                <option value="reduce">Reduce Consumption</option>
                <option value="quit">Quit Smoking</option>
              </select>
            </div>
            <Input
              label="Baseline Cigarettes Per Day"
              type="number"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
              required
            />
            <Input
              label="Daily Target Cigarettes"
              type="number"
              value={dailyTarget}
              onChange={(e) => setDailyTarget(e.target.value)}
              required
            />
            <Input
              label={`Pack Price (${settings.currency})`}
              type="number"
              value={packPrice}
              onChange={(e) => setPackPrice(e.target.value)}
              required
            />
            <Input
              label="Cigarettes Per Pack"
              type="number"
              value={cigsPerPack}
              onChange={(e) => setCigsPerPack(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" className="w-full" disabled={initMutation.isPending}>
              {initMutation.isPending ? 'Setting up...' : 'Start Tracking'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  if (statsPending) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (statsError) {
    return (
      <div className="text-center py-8 text-[var(--color-danger)]">
        <p>{getApiErrorMessage(statsError, 'Could not load smoking statistics.')}</p>
        <button className="underline" onClick={() => refetchStats()}>Retry</button>
      </div>
    );
  }

  const todayCount = stats?.today?.count || 0;
  const target = stats?.profile?.dailyTarget || 0;
  const moneySaved = stats?.moneySaved || 0;
  const streak = stats?.streak || 0;

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Smoking Tracker</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Mode: <span className="text-[var(--color-accent)] uppercase">{profile.mode}</span></p>
        </div>
        <Button onClick={() => setConfirmReset(true)} variant="secondary" size="sm">Reset Progress</Button>
      </header>

      {(logCigaretteMutation.error || logCravingMutation.error || resetMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(logCigaretteMutation.error || logCravingMutation.error || resetMutation.error)?.response?.data?.message || 'Could not update smoking data'}
        </p>
      )}

      {/* Stats summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 text-center">
          <div className="text-xs text-[var(--color-muted)]">Today's Count</div>
          <div className={`text-3xl font-bold font-display mt-1 ${todayCount <= target ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
            {todayCount} <span className="text-sm font-normal text-[var(--color-muted)]">/ {target}</span>
          </div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-xs text-[var(--color-muted)]">Smoke-Free Streak</div>
          <div className="text-3xl font-bold font-display text-[var(--color-accent)] mt-1">{streak} days</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-xs text-[var(--color-muted)]">Money Saved</div>
          <div className="text-3xl font-bold font-display text-[var(--color-success)] mt-1">{formatCurrency(moneySaved, settings.currency)}</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-xs text-[var(--color-muted)]">Status</div>
          <div className="text-lg font-bold font-display mt-1 text-white">
            {todayCount <= target ? '✅ Within Target' : '⚠️ Over Target'}
          </div>
        </Card>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 flex flex-col items-center text-center">
          <h3 className="font-medium text-white mb-2">Log Cigarette</h3>
          <p className="text-xs text-[var(--color-muted)] mb-4">Recorded when you smoke a cigarette</p>
          <Button onClick={() => logCigaretteMutation.mutate()} disabled={logCigaretteMutation.isPending} variant="danger">
            🚬 Smoke Cigarette
          </Button>
        </Card>

        <Card className="p-5 flex flex-col items-center text-center">
          <h3 className="font-medium text-white mb-2">Resist Craving</h3>
          <p className="text-xs text-[var(--color-muted)] mb-4">Earn XP and build discipline by resisting</p>
          <div className="w-full space-y-2 mb-3">
            <input
              type="text"
              placeholder="Craving note (optional)"
              value={cravingNotes}
              onChange={(e) => setCravingNotes(e.target.value)}
              className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white placeholder-[var(--color-faint)]"
            />
          </div>
          <div className="flex gap-2 w-full">
            <Button onClick={() => logCravingMutation.mutate(true)} disabled={logCravingMutation.isPending} variant="accent" className="flex-1">
              🛡️ Resisted (+5 XP)
            </Button>
            <Button onClick={() => logCravingMutation.mutate(false)} disabled={logCravingMutation.isPending} variant="secondary" className="flex-1">
              Gave In
            </Button>
          </div>
        </Card>
      </div>
      <ConfirmModal
        isOpen={confirmReset}
        title="Reset smoking progress?"
        message="This will remove your smoking profile and logs. This action cannot be undone."
        confirmText="Reset Progress"
        onConfirm={() => resetMutation.mutate()}
        onCancel={() => setConfirmReset(false)}
        loading={resetMutation.isPending}
      />
    </div>
  );
}