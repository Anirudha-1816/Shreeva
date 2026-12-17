import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { leaderboardApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { EmptyState } from '../../Components/EmptyState';

export default function LeaderboardPage() {
  const { data: leaderboard = [], isPending, error, refetch } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: ({ signal }) => leaderboardApi.getLeaderboard({}, { signal }),
  });

  const {
    data: userRanking,
    error: userRankingError,
    refetch: refetchUserRanking,
  } = useQuery({
    queryKey: ['leaderboard', 'user-ranking'],
    queryFn: ({ signal }) => leaderboardApi.getUserRanking(undefined, { signal }),
  });

  if (isPending) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  if (error) return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not load the leaderboard.')} <button className="underline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Leaderboard</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">See how you rank against the community</p>
      </header>

      {userRankingError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(userRankingError, 'Could not load your rank.')} <button className="underline" onClick={() => refetchUserRanking()}>Retry</button>
        </p>
      )}

      {userRanking && userRanking.rank && (
        <Card className="p-4 border-[var(--color-accent)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-[var(--color-accent)] text-black flex items-center justify-center font-bold text-lg">#{userRanking.rank}</div>
              <div>
                <p className="font-bold text-white">Your Current Rank</p>
                <p className="text-xs text-[var(--color-muted)]">Level {userRanking.level} • {userRanking.xp} XP</p>
              </div>
            </div>
            <div className="text-[var(--color-accent)] font-display text-xl">TOP {Math.round((userRanking.rank / (leaderboard.length || 1)) * 100)}%</div>
          </div>
        </Card>
      )}

      <Card className="p-0 overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-[var(--color-surface-2)] text-xs text-[var(--color-muted)] uppercase">
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3 text-right">Level</th>
              <th className="px-4 py-3 text-right">Total XP</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {leaderboard.length === 0 ? (
              <tr><td colSpan="4" className="px-4 py-10 text-center text-[var(--color-muted)]">Join the leaderboard in settings to see rankings</td></tr>
            ) : (
              leaderboard.map((entry) => (
                <tr key={entry.rank} className="border-t border-[var(--color-line)] hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 font-display text-lg">{entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : entry.rank}</td>
                  <td className="px-4 py-3 font-medium text-white">{entry.displayName}</td>
                  <td className="px-4 py-3 text-right text-[var(--color-accent)] font-bold">{entry.level}</td>
                  <td className="px-4 py-3 text-right font-display">{entry.xp.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}