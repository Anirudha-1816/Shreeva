import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import { AuthProvider } from './features/auth/AuthContext.jsx';
import { OfflineBadge } from './pwa/OfflineBadge.jsx';
import { PwaStatusToasts } from './pwa/UpdateToast.jsx';
import { IosInstallHint } from './pwa/IosInstallHint.jsx';
import { ApiProgress } from './Components/ApiProgress.jsx';
import { ThemeProvider } from './hooks/useTheme.jsx';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = error?.response?.status;
        if (status === 429 || (status && status < 500)) return false;
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
        <ApiProgress />
        <OfflineBadge />
        <PwaStatusToasts />
        <IosInstallHint />
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
);