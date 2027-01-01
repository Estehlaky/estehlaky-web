import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { listenForFailures, reportFailure } from '@/performance/failures';
import { AppBoundary } from '@/components/layout/AppBoundary';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { listenForAudioPermission } from '@/features/updates/sounds';
import { ConnectionStatus } from '@/components/layout/ConnectionStatus';
import { AuthProvider } from '@/auth/AuthContext';
import { ConfigError } from '@/components/layout/ConfigError';
import { ToastProvider } from '@/components/ui/Toast';
import { envErrors, envWarnings } from '@/config/env';
import '@/i18n';
import { App } from './App';

import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error) => reportFailure('Query', error) }),
  mutationCache: new MutationCache({ onError: (error) => reportFailure('Mutation', error) }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // The transport owns the retry budget. Keep cached screens visible while offline.
      refetchOnReconnect: 'always',
      retry: false,
    },
    // A paused mutation would execute later, even after the user left the form.
    mutations: { networkMode: 'always', retry: false },
  },
});

// Cancel reads before a rapid online event can reuse a doomed in-flight promise.
// TanStack refetches active observers on reconnect. Mutations are never queued here.
window.addEventListener('offline', () => {
  void queryClient.cancelQueries({ fetchStatus: 'fetching' }, { revert: true });
});
listenForAudioPermission();
const root = createRoot(document.getElementById('root')!);

if (envErrors.length > 0) {
  // A bad deployment fails loudly and clearly instead of showing a blank page.
  console.error('[config]', envErrors);
  root.render(<ConfigError errors={envErrors} />);
} else {
  listenForFailures();
  if (import.meta.env.VITE_WEB_VITALS === 'true' && navigator.doNotTrack !== '1' &&
      !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) {
    const path = location.pathname;
    void import('./performance/vitals').then(({ observe }) => observe(path)).catch(() => {});
  }
  envWarnings.forEach((warning) => console.warn('[config]', warning));
  root.render(
    <StrictMode>
      <AppBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <ConnectionStatus />
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </AppBoundary>
    </StrictMode>,
  );
}
