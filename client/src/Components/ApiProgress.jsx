import { useEffect, useRef, useState } from 'react';

export function ApiProgress() {
  const [pendingCount, setPendingCount] = useState(0);
  const [visible, setVisible] = useState(false);
  const [takingLonger, setTakingLonger] = useState(false);
  const pendingCountRef = useRef(0);

  useEffect(() => {
    let showTimer;
    let slowTimer;
    const handleStart = () => {
      pendingCountRef.current += 1;
      setPendingCount(pendingCountRef.current);
      if (pendingCountRef.current === 1) {
        showTimer = window.setTimeout(() => setVisible(true), 200);
        slowTimer = window.setTimeout(() => setTakingLonger(true), 8000);
      }
    };
    const handleEnd = () => {
      pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
      setPendingCount(pendingCountRef.current);
      if (pendingCountRef.current === 0) {
        window.clearTimeout(showTimer);
        window.clearTimeout(slowTimer);
        setVisible(false);
        setTakingLonger(false);
      }
    };

    window.addEventListener('shreeva:api-request-start', handleStart);
    window.addEventListener('shreeva:api-request-end', handleEnd);
    return () => {
      window.removeEventListener('shreeva:api-request-start', handleStart);
      window.removeEventListener('shreeva:api-request-end', handleEnd);
      window.clearTimeout(showTimer);
      window.clearTimeout(slowTimer);
    };
  }, []);

  if (!visible || !pendingCount) return null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-[120] h-1 bg-[var(--color-accent)]/15"
      role="status"
      aria-live="polite"
      aria-label={takingLonger ? 'Request taking longer than expected' : 'Request in progress'}
      aria-busy="true"
    >
      <div className="h-full w-1/3 animate-[api-progress_1.2s_ease-in-out_infinite] bg-[var(--color-accent)] motion-reduce:animate-none" />
      {takingLonger && (
        <span className="absolute right-3 top-2 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-muted)] shadow-lg">
          Request taking longer than expected. Check this screen for retry options.
        </span>
      )}
    </div>
  );
}
