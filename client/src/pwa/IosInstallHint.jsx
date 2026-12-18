// Gives iPhone and iPad users a small, dismissible Safari install hint.
import { useState } from 'react';
import { isIosSafari, usePwaInstall } from './usePwaInstall.js';

const IOS_HINT_KEY = 'sheeva-ios-install-hint-dismissed';

// Purpose: show the iOS Add to Home Screen hint only when needed.
export function IosInstallHint() {
  const { isInstalled } = usePwaInstall();
  const [dismissed, setDismissed] = useState(
    () => window.localStorage.getItem(IOS_HINT_KEY) === '1',
  );

  if (isInstalled || !isIosSafari() || dismissed) return null;

  // Purpose: remember dismissal and close the hint.
  const dismiss = () => {
    window.localStorage.setItem(IOS_HINT_KEY, '1');
    setDismissed(true);
  };

  return (
    <aside
      role="status"
      className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-4 z-[125] max-w-[calc(100vw-32px)] rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-popover)] p-3 text-sm text-[var(--color-text)] shadow-xl sm:max-w-sm"
    >
      <p>Tap Share, then Add to Home Screen.</p>
      <button
        type="button"
        onClick={dismiss}
        className="mt-2 min-h-11 rounded-[var(--radius-control)] px-3 text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]"
      >
        Dismiss
      </button>
    </aside>
  );
}
