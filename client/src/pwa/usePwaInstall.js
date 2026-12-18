// Captures Android install prompts and reports iOS standalone/install state.
import { useEffect, useState } from 'react';

// Purpose: detect iPhone or iPad Safari where beforeinstallprompt is unavailable.
export function isIosSafari() {
  const userAgent = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  return isIos && !isOtherBrowser;
}

// Purpose: provide canInstall, install and isInstalled for UI actions.
export function usePwaInstall() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(
    () => window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true,
  );

  useEffect(() => {
    // Purpose: capture the browser install prompt and keep it available for one action.
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    // Purpose: hide install actions once the app becomes installed.
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Purpose: open the browser install prompt and report whether it was accepted.
  const install = async () => {
    if (!installPrompt) return null;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setIsInstalled(true);
    setInstallPrompt(null);
    return choice.outcome;
  };

  return {
    canInstall: Boolean(installPrompt),
    install,
    isInstalled,
  };
}
