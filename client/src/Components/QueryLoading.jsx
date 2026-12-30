import { useEffect, useState } from 'react';
import { Spinner } from './Spinner';
import { Button } from './Button';

export function QueryLoading({ label = 'Loading data', onRetry, className = '' }) {
  const [shown, setShown] = useState(false);
  const [takingLonger, setTakingLonger] = useState(false);

  useEffect(() => {
    const showTimer = window.setTimeout(() => setShown(true), 200);
    const slowTimer = window.setTimeout(() => setTakingLonger(true), 8000);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(slowTimer);
    };
  }, []);

  if (!shown) return null;

  return (
    <div className={`space-y-3 ${className}`} role="status" aria-busy="true">
      <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
        <Spinner label={label} />
        {takingLonger ? 'Still loading. This is taking longer than expected.' : `${label}…`}
        {takingLonger && onRetry && (
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-10 animate-pulse rounded-lg bg-[var(--color-surface-2)] motion-reduce:animate-none" />
        <div className="h-16 animate-pulse rounded-lg bg-[var(--color-surface-2)] motion-reduce:animate-none" />
        <div className="h-16 animate-pulse rounded-lg bg-[var(--color-surface-2)] motion-reduce:animate-none" />
      </div>
    </div>
  );
}
