// Controls a prompted service-worker update so Shreeva never reloads by itself.
import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const READY_TOAST_KEY = 'sheeva-pwa-ready-shown';

// Purpose: register the worker, offer hourly update checks and expose prompt actions.
export function usePwaUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateServiceWorker, setUpdateServiceWorker] = useState(null);

  useEffect(() => {
    let updateTimer;

    // Purpose: keep the app on the current page until the user presses Update.
    const update = registerSW({
      immediate: true,
      onNeedRefresh: () => setNeedRefresh(true),
      onOfflineReady: () => setOfflineReady(true),
      onRegisteredSW: (_url, registration) => {
        // WHY: a new worker is checked once at startup and about once an hour.
        registration?.update();
        if (registration) {
          updateTimer = window.setInterval(() => registration.update(), 60 * 60 * 1000);
        }
      },
    });

    setUpdateServiceWorker(() => () => update(true));

    return () => {
      window.clearInterval(updateTimer);
      setUpdateServiceWorker(null);
    };
  }, []);

  useEffect(() => {
    if (!offlineReady) return;
    // WHY: the first-install handoff should appear once, never on every launch.
    if (!window.localStorage.getItem(READY_TOAST_KEY)) {
      window.localStorage.setItem(READY_TOAST_KEY, '1');
      const toastTimer = window.setTimeout(() => setOfflineReady(false), 5000);
      return () => window.clearTimeout(toastTimer);
    } else {
      setOfflineReady(false);
    }
    return undefined;
  }, [offlineReady]);

  // Purpose: remember and clear the refresh prompt after user action.
  const applyUpdate = () => {
    if (updateServiceWorker) {
      updateServiceWorker();
    }
  };

  const showReadyToast = offlineReady
    && window.localStorage.getItem(READY_TOAST_KEY) === '1';

  return { needRefresh, offlineReady: showReadyToast, applyUpdate };
}
