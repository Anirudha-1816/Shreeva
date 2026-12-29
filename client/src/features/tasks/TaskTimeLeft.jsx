import { useEffect, useState } from 'react';
import { calculateTaskTimeLeft } from './taskTimeLeft';

function TimeIcon({ tone }) {
  if (tone === 'success') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 4.5V8l2.25 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === 'warning') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
        <path d="M8 2.25 14 13H2L8 2.25Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M8 6v3.5M8 11.5v.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'danger') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 4.5v4M8 11.5v.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 4.5V8l2.25 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TaskTimeLeft({ task, active = true, compact = false }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!active) return undefined;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, [active, task?._id, task?.dueDate, task?.dueTime, task?.status]);

  const result = calculateTaskTimeLeft(task, now);
  if (compact && result.state === 'none') return null;

  const toneClasses = {
    success: 'border-[var(--color-success)]/20 bg-[var(--color-success)]/10 text-[var(--color-success)]',
    warning: 'border-[var(--color-warning)]/25 bg-[var(--color-warning)]/10 text-[var(--color-warning)]',
    danger: 'border-[var(--color-danger)]/20 bg-[var(--color-danger)]/10 text-[var(--color-danger)]',
    neutral: 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-muted)]',
  };
  const barClasses = {
    success: 'bg-[var(--color-success)]',
    warning: 'bg-[var(--color-warning)]',
    danger: 'bg-[var(--color-danger)]',
    neutral: 'bg-[var(--color-muted)]',
  };

  return (
    <section
      className={compact
        ? `inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2 py-1 text-xs ${toneClasses[result.tone]}`
        : `rounded-[var(--radius-card)] border p-4 ${toneClasses[result.tone]}`}
      aria-label={`Time left: ${result.label}`}
    >
      <div className="flex items-center gap-2">
        <span className="shrink-0"><TimeIcon tone={result.tone} /></span>
        <strong className={compact ? 'whitespace-nowrap text-xs font-medium leading-tight' : 'text-xl font-semibold leading-tight sm:text-2xl'}>
          {result.label}
        </strong>
      </div>
      {!compact && result.state !== 'none' && (
        <p className="mt-1.5 text-sm opacity-90">{result.subtitle}</p>
      )}
      {!compact && result.state === 'active' && result.progress !== null && (
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--color-line)]"
          role="progressbar"
          aria-label="Time passed from task creation to deadline"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(result.progress)}
        >
          <span
            className={`block h-full rounded-full ${barClasses[result.tone]}`}
            style={{ width: `${result.progress}%` }}
          />
        </div>
      )}
    </section>
  );
}
