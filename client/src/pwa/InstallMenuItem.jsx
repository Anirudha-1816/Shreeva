import { useState } from 'react';
// Provides the install action wherever Shreeva's user menu or Settings appears.
import { isIosSafari, usePwaInstall } from './usePwaInstall.js';

// Purpose: render one install button and hide it when the app is already installed.
export function InstallMenuItem({ className = '', showFallback = false }) {
  const { canInstall, install, isInstalled } = usePwaInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) {
    return showFallback
      ? <p role="status" className="mt-3 text-sm text-[var(--color-muted)]">Shreeva is already installed on this device.</p>
      : null;
  }
  if (!canInstall && !showFallback) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (canInstall) {
            install();
            return;
          }
          setShowInstructions((visible) => !visible);
        }}
        aria-expanded={!canInstall ? showInstructions : undefined}
        className={className}
      >
        {canInstall ? 'Install Shreeva' : 'How to install'}
      </button>
      {showFallback && !canInstall && showInstructions && (
        <p role="status" className="mt-2 text-sm text-[var(--color-muted)]">
          {isIosSafari()
            ? 'In Safari, tap Share, then choose Add to Home Screen.'
            : 'Open your browser menu and choose Install Shreeva or Add to Home screen.'}
        </p>
      )}
    </>
  );
}