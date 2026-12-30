// Shows PWA lifecycle messages without interrupting the current workout or page.
import { usePwaUpdate } from './usePwaUpdate.js';

// Purpose: render update and first-install feedback in one bottom-right toast area.

export function PwaStatusToasts() {
  const { needRefresh, offlineReady, applyUpdate } = usePwaUpdate();

  if (!needRefresh && !offlineReady) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-[130] max-w-[calc(100vw-32px)] rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-popover)] px-4 py-3 text-sm text-[var(--color-text)] shadow-xl"
    >
      {needRefresh ? (
        <div className="flex items-center gap-3">
          <span>New updates are available</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="touch-manipulation rounded-[var(--radius-control)] border border-[var(--color-accent)] bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-white"
          >
            Update now
          </button>
        </div>
      ) : (
        <span>Ready to work offline</span>
      )}
    </div>
  );
}
