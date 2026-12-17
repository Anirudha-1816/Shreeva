import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { questsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { EmptyState } from '../../Components/EmptyState';

export default function QuestsPage() {
  const queryClient = useQueryClient();
  const { data: quests = [], isPending, error, refetch } = useQuery({
    queryKey: ['quests'],
    queryFn: ({ signal }) => questsApi.getDaily({ signal }),
  });

  const completeMutation = useMutation({
    mutationFn: questsApi.complete,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quests'] }),
  });

  if (isPending) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  if (error) return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not load quests.')} <button className="underline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Daily Quests</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">Complete daily challenges to earn bonus XP</p>
      </header>

      {completeMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {completeMutation.error.response?.data?.message || 'Could not complete the quest'}
        </p>
      )}

      {quests.length === 0 ? (
        <EmptyState icon="⚔️" title="No quests today" description="Check back tomorrow for new challenges" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quests.map((q) => (
            <Card key={q._id} className={`p-5 flex flex-col justify-between border-l-4 ${q.completed ? 'border-[var(--color-success)]' : 'border-[var(--color-accent)]'}`}>
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-white text-lg">{q.title}</h3>
                  <span className="bg-[var(--color-surface-2)] text-[var(--color-accent)] px-2 py-0.5 rounded-full text-[10px] font-bold">+{q.xpReward} XP</span>
                </div>
                <p className="text-sm text-[var(--color-muted)] mb-4">{q.description}</p>
              </div>

              <div className="flex justify-end gap-2 mt-2">
                {q.completed
                  ? <span className="text-[var(--color-success)] text-xs font-bold">✓ Completed</span>
                  : <Button size="sm" variant="accent" onClick={() => completeMutation.mutate(q.questKey)} disabled={completeMutation.isPending}>Complete Quest</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}