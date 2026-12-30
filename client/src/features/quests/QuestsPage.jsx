import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { questsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { QueryLoading } from '../../Components/QueryLoading';

export default function QuestsPage() {
  const queryClient = useQueryClient();
  const questsQuery = useQuery({
    queryKey: ['quests'],
    queryFn: ({ signal }) => questsApi.getDaily({ signal }),
  });
  const completeMutation = useMutation({
    mutationFn: questsApi.complete,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quests'] }),
  });

  if (questsQuery.isPending) return <QueryLoading label="Loading quests" onRetry={() => questsQuery.refetch()} />;
  if (questsQuery.error) {
    return <div className="py-8 text-center text-sm text-[var(--color-danger)]">{getApiErrorMessage(questsQuery.error, 'Could not load quests.')} <button type="button" className="underline" onClick={() => questsQuery.refetch()}>Retry</button></div>;
  }

  const quests = questsQuery.data || [];
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Daily Quests</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Complete daily challenges to earn bonus XP</p>
      </header>

      {completeMutation.error && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(completeMutation.error, 'Could not complete the quest.')}</p>}

      {quests.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">No quests today</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {quests.map((quest) => (
            <article key={quest._id} className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 flex-1 break-words text-sm font-semibold text-[var(--color-text)]">{quest.title}</h2>
                <span className="shrink-0 rounded-full bg-[var(--color-accent)]/15 px-2 py-0.5 text-xs text-[var(--color-accent)]">+{quest.xpReward} XP</span>
              </div>
              <p className="mt-2 break-words text-sm text-[var(--color-muted)]">{quest.description}</p>
              <div className="mt-4 flex justify-end">
                {quest.completed ? (
                  <span className="text-xs text-[var(--color-success)]">Completed</span>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    pending={completeMutation.isPending && completeMutation.variables === quest.questKey}
                    pendingText="Completing…"
                    disabled={completeMutation.isPending && completeMutation.variables === quest.questKey}
                    onClick={() => completeMutation.mutate(quest.questKey)}
                  >
                    Complete quest
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
