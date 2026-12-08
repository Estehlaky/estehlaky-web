import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/api/errors';
import { AuthProvider } from '@/auth/AuthContext';
import { ConfigError } from '@/components/layout/ConfigError';
import { ToastProvider } from '@/components/ui/Toast';
import { envErrors, envWarnings } from '@/config/env';
import '@/i18n';
import { App } from './App';

import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't retry client errors (401/403/404/409...); do retry flaky network and 5xx once.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
    },
  },
});

const root = createRoot(document.getElementById('root')!);

if (envErrors.length > 0) {
  // A bad deployment fails loudly and clearly instead of showing a blank page.
  console.error('[config]', envErrors);
  root.render(<ConfigError errors={envErrors} />);
} else {
  envWarnings.forEach((warning) => console.warn('[config]', warning));
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}
