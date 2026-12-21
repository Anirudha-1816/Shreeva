// Provides the install action wherever Shreeva's user menu or Settings appears.
import { usePwaInstall } from './usePwaInstall.js';

// Purpose: render one install button and hide it when the app is already installed.
export function InstallMenuItem({ className = '' }) {
  const { canInstall, install, isInstalled } = usePwaInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={install}
      className={className}
    >
      Install Shreeva
    </button>
  );
}