import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sleepApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ProgressButton } from '../../motion/ProgressButton';

export default function SleepPage() {
  const queryClient = useQueryClient();
  const [sleep, setSleep] = useState({ bedtime: '', wakeTime: '', quality: 3, notes: '' });
  const [errorMessage, setErrorMessage] = useState('');
  const summaryQuery = useQuery({
    queryKey: ['sleep-summary'],
    queryFn: ({ signal }) => sleepApi.getWeeklySummary({ signal }),
  });
  const mutation = useMutation({
    mutationFn: sleepApi.log,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sleep-summary'] });
      setErrorMessage('');
    },
  });

  const saveSleep = (event) => {
    event.preventDefault();
    if (!sleep.bedtime || !sleep.wakeTime) {
      setErrorMessage('Enter both bedtime and wake time.');
      return;
    }
    mutation.mutate({
      ...sleep,
      bedtime: new Date(sleep.bedtime),
      wakeTime: new Date(sleep.wakeTime),
      quality: Number(sleep.quality),
    });
  };

  const summary = summaryQuery.data;
  return (
    <div className="mx-auto max-w-[800px] space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Sleep</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Track rest and notice your weekly rhythm</p>
      </header>

      {(summaryQuery.error || mutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {mutation.error
            ? getApiErrorMessage(mutation.error, 'Could not save sleep data.')
            : getApiErrorMessage(summaryQuery.error, 'Sleep data could not be loaded.')}
          {summaryQuery.error && (
            <button type="button" className="ml-2 underline" onClick={() => summaryQuery.refetch()}>Retry summary</button>
          )}
        </p>
      )}

      <section className="grid gap-4 md:grid-cols-[minmax(0,1.45fr)_minmax(240px,.55fr)]">
        <form onSubmit={saveSleep} className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--color-text)]">Log sleep</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs text-[var(--color-muted)]">
              Bedtime
              <input
                type="datetime-local"
                value={sleep.bedtime}
                required
                onChange={(event) => setSleep((current) => ({ ...current, bedtime: event.target.value }))}
                className="mt-1 min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] sm:text-sm"
              />
            </label>
            <label className="text-xs text-[var(--color-muted)]">
              Wake time
              <input
                type="datetime-local"
                value={sleep.wakeTime}
                required
                onChange={(event) => setSleep((current) => ({ ...current, wakeTime: event.target.value }))}
                className="mt-1 min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] sm:text-sm"
              />
            </label>
          </div>
          <label className="mt-5 block text-xs text-[var(--color-muted)]">
            Quality: {sleep.quality}/5
            <input
              type="range"
              min="1"
              max="5"
              value={sleep.quality}
              onChange={(event) => setSleep((current) => ({ ...current, quality: event.target.value }))}
              className="mt-2 w-full accent-[var(--color-accent)]"
            />
          </label>
          <label className="mt-4 block text-xs text-[var(--color-muted)]">
            Notes
            <textarea
              value={sleep.notes}
              onChange={(event) => setSleep((current) => ({ ...current, notes: event.target.value }))}
              rows={3}
              placeholder="Optional"
              className="mt-1 w-full resize-none rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] sm:text-sm"
            />
          </label>
          {errorMessage && <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">{errorMessage}</p>}
          <div className="mt-5 flex justify-end">
            <ProgressButton type="submit" pending={mutation.isPending} className="w-full sm:w-auto">Save log</ProgressButton>
          </div>
        </form>

        <aside className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Weekly summary</h2>
          {summaryQuery.isPending ? (
            <p className="mt-5 text-sm text-[var(--color-muted)]">Loading...</p>
          ) : summaryQuery.error ? (
            <p className="mt-5 text-sm text-[var(--color-muted)]">Summary unavailable</p>
          ) : (
            <div className="mt-5 space-y-5">
              <div>
                <div className="text-3xl font-semibold text-[var(--color-accent)] tabular-nums">{(summary?.averageDuration || 0).toFixed(1)}h</div>
                <div className="mt-1 text-xs text-[var(--color-muted)]">Average duration</div>
              </div>
              <div>
                <div className="text-3xl font-semibold text-[var(--color-text)] tabular-nums">{summary?.consistencyScore || 0}%</div>
                <div className="mt-1 text-xs text-[var(--color-muted)]">Consistency</div>
              </div>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
