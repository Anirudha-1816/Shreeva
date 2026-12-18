// Shows a small, non-blocking offline status in the app shell.
import { useOnlineStatus } from './useOnlineStatus.js';

// Purpose: render the network pill only while the app is offline.
export function OfflineBadge() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed left-1/2 top-[calc(48px+env(safe-area-inset-top))] z-[80] -translate-x-1/2 rounded-full border border-[var(--color-warning)]/40 bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-warning)] shadow-lg"
    >
      Offline
    </div>
  );
}
