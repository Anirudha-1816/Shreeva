import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { reviewsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { EmptyState } from '../../Components/EmptyState';

export default function ReviewsPage() {
  const { data: daily, isPending, error, refetch } = useQuery({
    queryKey: ['reviews', 'daily'],
    queryFn: ({ signal }) => reviewsApi.getDaily({}, { signal }),
  });

  if (isPending) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  if (error) return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(error, "Could not load today's review.")} <button className="underline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Daily Review</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">Review your day and prepare for tomorrow</p>
      </header>

      {!daily ? (
        <EmptyState icon="📋" title="No reviews yet" description="Start reviewing your days to track your progress" />
      ) : (
        <Card className="p-4 space-y-3">
          <p className="text-xs text-[var(--color-muted)]">{new Date(daily.date).toLocaleDateString()}</p>
          {daily.mood && <p className="text-sm text-white">Mood: {daily.mood}/5</p>}
          {daily.win && <p className="text-sm text-[var(--color-text)]"><strong>Win:</strong> {daily.win}</p>}
          {daily.lesson && <p className="text-sm text-[var(--color-text)]"><strong>Lesson:</strong> {daily.lesson}</p>}
          {daily.tomorrowFocus && <p className="text-sm text-[var(--color-text)]"><strong>Tomorrow's focus:</strong> {daily.tomorrowFocus}</p>}
        </Card>
      )}
    </div>
  );
}