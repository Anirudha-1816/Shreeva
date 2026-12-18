// Tracks browser connectivity for offline status without changing query or mutation behavior.
import { useEffect, useState } from 'react';
import { onlineManager } from '@tanstack/react-query';

// Purpose: expose the browser network state to the app shell.
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    // Purpose: keep the browser state and TanStack Query online state aligned.
    const handleOnline = () => {
      setIsOnline(true);
      onlineManager.setOnline(true);
    };
    // Purpose: keep failed network actions visible as friendly offline behavior.
    const handleOffline = () => {
      setIsOnline(false);
      onlineManager.setOnline(false);
    };

    onlineManager.setOnline(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
