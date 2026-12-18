import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { reviewsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { CountFooter, NotionTable, TableHeader } from '../../Components/Notion';

export default function ReviewsPage() {
  const reducedMotion = useReducedMotion();
  const reviewQuery = useQuery({
    queryKey: ['reviews', 'daily'],
    queryFn: ({ signal }) => reviewsApi.getDaily({}, { signal }),
  });

  if (reviewQuery.isPending) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" /></div>;
  }

  const daily = reviewQuery.data;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Daily Review</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Review your day and prepare for tomorrow</p>
      </header>

      {reviewQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(reviewQuery.error, "Could not load today's review.")}{' '}
          <button type="button" className="underline" onClick={() => reviewQuery.refetch()}>Retry</button>
        </p>
      )}

      {!daily ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center">
          <p className="text-sm text-[var(--color-muted)]">No review has been created yet.</p>
          <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => reviewQuery.refetch()}>
            Refresh
          </Button>
        </div>
      ) : (
        <>
          <article className="space-y-4 rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                {daily.date ? new Date(daily.date).toLocaleDateString() : 'Daily review'}
              </h2>
              <span className="rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-xs text-[var(--color-muted)]">
                Mood {daily.mood ? `${daily.mood}/5` : '—'}
              </span>
            </div>
            <dl className="space-y-3">
              {[
                ['Win', daily.win],
                ['Lesson', daily.lesson],
                ["Tomorrow's focus", daily.tomorrowFocus],
              ].map(([label, value]) => (
                <div key={label} className="border-t border-[var(--color-line)] pt-3">
                  <dt className="text-xs font-medium text-[var(--color-muted)]">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-[var(--color-text)]">{value || '—'}</dd>
                </div>
              ))}
            </dl>
          </article>
          <div className="hidden sm:block">
            <NotionTable tableClassName="min-w-[680px]">
              <TableHeader columns={[
                { id: 'date', label: 'Date' },
                { id: 'mood', label: 'Mood' },
                { id: 'win', label: 'Win', className: 'min-w-[180px]' },
                { id: 'lesson', label: 'Lesson', className: 'min-w-[180px]' },
                { id: 'focus', label: "Tomorrow's focus", className: 'min-w-[180px]' },
              ]} />
              <tbody>
                <motion.tr
                  initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.16 }}
                  className="h-[46px] border-b border-[var(--color-line)] hover:bg-[var(--color-hover)]"
                >
                  <td className="whitespace-nowrap px-3 py-2 text-sm text-[var(--color-muted)]">
                    {daily.date ? new Date(daily.date).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-3 py-2 text-sm text-[var(--color-text)]">{daily.mood ? `${daily.mood}/5` : '—'}</td>
                  <td className="max-w-[220px] px-3 py-2 text-sm text-[var(--color-text)]"><span className="block truncate">{daily.win || '—'}</span></td>
                  <td className="max-w-[220px] px-3 py-2 text-sm text-[var(--color-text)]"><span className="block truncate">{daily.lesson || '—'}</span></td>
                  <td className="max-w-[220px] px-3 py-2 text-sm text-[var(--color-text)]"><span className="block truncate">{daily.tomorrowFocus || '—'}</span></td>
                </motion.tr>
              </tbody>
              <CountFooter count={1} columnCount={5} />
            </NotionTable>
          </div>
        </>
      )}
    </div>
  );
}
