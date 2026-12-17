import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sleepApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Input } from '../../Components/Input';
import { Button } from '../../Components/Button';

export default function SleepPage() {
  const queryClient = useQueryClient();
  const [sleep, setSleep] = useState({ bedtime: '', wakeTime: '', quality: 3, notes: '' });

  const {
    data: summary,
    isPending: summaryPending,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['sleep-summary'],
    queryFn: ({ signal }) => sleepApi.getWeeklySummary({ signal }),
  });

  const mutation = useMutation({
    mutationFn: sleepApi.log,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sleep-summary'] });
    }
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Sleep</h1>
      </header>

      {(summaryError || mutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {mutation.error
            ? getApiErrorMessage(mutation.error, 'Could not save sleep data.')
            : getApiErrorMessage(summaryError, 'Sleep data could not be loaded.')}
          {summaryError && <button className="ml-2 underline" onClick={() => refetchSummary()}>Retry summary</button>}
        </p>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        <Card className="p-4 md:col-span-2">
          <h3 className="font-semibold text-white mb-4">Log Sleep</h3>
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate({...sleep, bedtime: new Date(sleep.bedtime), wakeTime: new Date(sleep.wakeTime)}); }} className="grid grid-cols-2 gap-3">
            <Input label="Bedtime" type="datetime-local" onChange={e => setSleep({...sleep, bedtime: e.target.value})} required />
            <Input label="Wake Time" type="datetime-local" onChange={e => setSleep({...sleep, wakeTime: e.target.value})} required />
            <div className="col-span-2">
              <label className="text-xs text-[var(--color-muted)]">Quality (1-5)</label>
              <input type="range" min="1" max="5" value={sleep.quality} onChange={e => setSleep({...sleep, quality: e.target.value})} className="w-full mt-2 accent-[var(--color-accent)]" />
            </div>
            <Button type="submit" className="col-span-2" disabled={mutation.isPending}>Save Log</Button>
          </form>
        </Card>
        <Card className="p-4">
          <h3 className="font-semibold text-white mb-4">Weekly Summary</h3>
          {summaryPending ? (
            <p className="text-sm text-[var(--color-muted)]">Loading weekly summary...</p>
          ) : summaryError ? (
            <p className="text-sm text-[var(--color-muted)]">{getApiErrorMessage(summaryError, 'Weekly summary unavailable.')}</p>
          ) : (
            <>
              <div className="text-2xl text-[var(--color-accent)] font-display">{(summary?.averageDuration || 0).toFixed(1)} hrs</div>
              <div className="text-xs text-[var(--color-muted)] mb-4">Avg Duration</div>
              <div className="text-2xl text-[var(--color-accent)] font-display">{summary?.consistencyScore || 0}%</div>
              <div className="text-xs text-[var(--color-muted)]">Consistency</div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}