import { useQuery } from '@tanstack/react-query';
import { leaderboardApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { ProfileAvatar } from '../../Components/ProfileAvatar';
import { CountFooter, NotionTable, TableHeader } from '../../Components/Notion';

export default function LeaderboardPage() {
  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard'],
    queryFn: ({ signal }) => leaderboardApi.getLeaderboard({}, { signal }),
  });
  const rankingQuery = useQuery({
    queryKey: ['leaderboard', 'user-ranking'],
    queryFn: ({ signal }) => leaderboardApi.getUserRanking(undefined, { signal }),
  });

  if (leaderboardQuery.isPending) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" /></div>;
  if (leaderboardQuery.error) return <div className="py-8 text-center text-sm text-[var(--color-danger)]">{getApiErrorMessage(leaderboardQuery.error, 'Could not load the leaderboard.')}</div>;

  const leaderboard = leaderboardQuery.data || [];
  const userRanking = rankingQuery.data;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Leaderboard</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">See how you rank against the community</p>
      </header>

      {rankingQuery.error && <p role="alert" className="text-sm text-[var(--color-danger)]">{getApiErrorMessage(rankingQuery.error, 'Could not load your rank.')}</p>}
      {userRanking?.rank && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-popover)] border border-[var(--color-accent)]/40 p-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--color-text)]">Your rank #{userRanking.rank}</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Level {userRanking.level} · {userRanking.xp} XP</p>
          </div>
          <span className="shrink-0 text-sm text-[var(--color-accent)]">Top {Math.round((userRanking.rank / (leaderboard.length || 1)) * 100)}%</span>
        </div>
      )}

      {leaderboard.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">Join the leaderboard in settings to see rankings</div>
      ) : (
        <>
          <ol className="space-y-2 sm:hidden">
            {leaderboard.map((entry) => (
              <li key={entry.rank} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-[var(--color-muted)]">#{entry.rank}</span>
                  <ProfileAvatar
                    user={{
                      userId: entry.userId,
                      displayName: entry.displayName,
                      profilePhoto: { uploadedAt: entry.profilePhotoUpdatedAt },
                    }}
                    hasPhoto={entry.hasProfilePhoto}
                    loadPhoto={() => leaderboardApi.getProfilePhotoBlob(entry.userId)}
                    className="h-10 w-10 text-sm"
                  />
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-[var(--color-text)]">{entry.displayName}</p>
                    <p className="mt-1 text-xs text-[var(--color-accent)]">Level {entry.level}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-[var(--color-muted)]">Total XP</p>
                  <p className="text-sm font-medium tabular-nums text-[var(--color-text)]">{entry.xp.toLocaleString()}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="hidden sm:block">
            <NotionTable tableClassName="min-w-[600px]">
              <TableHeader columns={[
                { id: 'rank', label: 'Rank', className: 'w-20' },
                { id: 'user', label: 'User', className: 'min-w-[220px]' },
                { id: 'level', label: 'Level' },
                { id: 'xp', label: 'Total XP' },
              ]} />
              <tbody>
                {leaderboard.map((entry) => (
                  <tr key={entry.rank} className="h-[46px] border-b border-[var(--color-line)] hover:bg-[var(--color-hover)]">
                    <td className="px-3 py-2 text-sm font-medium text-[var(--color-text)]">{entry.rank}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          user={{
                            userId: entry.userId,
                            displayName: entry.displayName,
                            profilePhoto: { uploadedAt: entry.profilePhotoUpdatedAt },
                          }}
                          hasPhoto={entry.hasProfilePhoto}
                          loadPhoto={() => leaderboardApi.getProfilePhotoBlob(entry.userId)}
                          className="h-8 w-8 text-xs"
                        />
                        <span className="text-sm font-medium text-[var(--color-text)]">{entry.displayName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-sm text-[var(--color-accent)]">{entry.level}</td>
                    <td className="px-3 py-2 text-right text-sm tabular-nums text-[var(--color-text)]">{entry.xp.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
              <CountFooter count={leaderboard.length} columnCount={4} />
            </NotionTable>
          </div>
        </>
      )}
    </div>
  );
}
