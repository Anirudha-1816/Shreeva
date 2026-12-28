import { Link } from 'react-router-dom';
import { Card } from '../../Components/Card';

export default function ChartCard({
  title,
  unit,
  takeaway,
  empty,
  emptyMessage = 'There is no data in this period yet.',
  emptyDescription = 'Add a first entry to start seeing progress here.',
  actionLabel,
  actionTo,
  className = '',
  children,
}) {
  const iconKey = title.toLowerCase();
  const icon = iconKey.includes('expense') || iconKey.includes('savings') || iconKey.includes('income')
    ? 'finance'
    : iconKey.includes('workout') || iconKey.includes('weight') || iconKey.includes('measurement')
      ? 'fitness'
      : iconKey.includes('habit')
        ? 'habit'
        : iconKey.includes('task') || iconKey.includes('quest')
          ? 'task'
          : iconKey.includes('xp')
            ? 'xp'
            : iconKey.includes('journal') || iconKey.includes('mood')
              ? 'journal'
              : 'note';

  return (
    <Card className={`app-dashboard-card app-analytics-card p-4 sm:p-5 ${className}`}>
      <div className="app-analytics-card-header mb-4">
        <h2 className="font-semibold text-[var(--color-text)]">{title}</h2>
        <p className="mt-1 text-xs text-[var(--color-muted)]">{unit}</p>
      </div>
      {empty ? (
        <div className="app-analytics-empty">
          <div className="app-analytics-empty-icon" aria-hidden="true" data-icon={icon}>
            {icon === 'finance' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="8" /><path d="M12 7v10M9.5 9.5C9.5 8.7 10.5 8 12 8s2.5.7 2.5 1.5S13.5 11 12 11s-2.5.7-2.5 1.5S10.5 14 12 14s2.5.7 2.5 1.5S13.5 17 12 17" />
              </svg>
            )}
            {icon === 'fitness' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12" />
              </svg>
            )}
            {icon === 'habit' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 2.5 2.5L16 9" />
              </svg>
            )}
            {(icon === 'task' || icon === 'xp') && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" />
              </svg>
            )}
            {icon === 'journal' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h4" />
              </svg>
            )}
            {icon === 'note' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 4h14v12l-4 4H5zM15 16h4l-4 4" /><path d="M8 8h8M8 12h5" />
              </svg>
            )}
          </div>
          <p className="text-sm font-medium text-[var(--color-text)]">{emptyMessage}</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--color-muted)]">{emptyDescription}</p>
          {actionTo && actionLabel && (
            <Link
              to={actionTo}
              className="mt-3 inline-flex items-center rounded-md border border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-hover)]"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      ) : children}
      {!empty && takeaway && (
        <p className="mt-3 border-t border-[var(--color-line)] pt-3 text-xs leading-relaxed text-[var(--color-muted)]">
          {takeaway}
        </p>
      )}
    </Card>
  );
}
