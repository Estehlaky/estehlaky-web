import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { retryEvent } from '@/api/connection';
import { ErrorState } from '@/components/ui/feedback';
import { errorMessage } from '@/lib/errorMessage';
import { isTransient } from '@/api/errors';
import { authApi } from '@/api/auth';
import { meApi } from '@/api/me';
import { onSessionEnded, refreshSession } from '@/api/client';
import { tokens } from '@/api/tokens';
import type { AuthResponseDto, UserDto } from '@/api/types';
import { applyAppearance } from '@/lib/appearance';
import { bootstrapSession } from './bootstrap';
import { useToast } from '@/components/ui/Toast';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: Status;
  user: UserDto | null;
  /** Store a fresh token pair and the signed-in user. */
  signIn: (auth: AuthResponseDto) => void;
  /** Replace the signed-in user's profile without touching the tokens. */
  updateUser: (user: UserDto) => void;
  /** Local sign-out. Pass remote=false when the server already ended every session. */
  signOut: (remote?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [state, setState] = useState<{ status: Status; user: UserDto | null }>(() => ({
    status: tokens.hasSessionHint ? 'loading' : 'anonymous', user: null,
  }));

  const [bootError, setBootError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  const retryBoot = useCallback(() => {
    setBootError(undefined);
    setAttempt((x) => x + 1);
  }, []);

  useEffect(() => {
    if (!bootError) return;
    window.addEventListener('online', retryBoot);
    window.addEventListener(retryEvent, retryBoot);
    return () => {
      window.removeEventListener('online', retryBoot);
      window.removeEventListener(retryEvent, retryBoot);
    };
  }, [bootError, retryBoot]);

  const signIn = useCallback((auth: AuthResponseDto) => {
    tokens.set(auth);
    setState({ status: 'authenticated', user: auth.user });
    applyAppearance(auth.user);
  }, []);

  const updateUser = useCallback((user: UserDto) => {
    setState((s) => (s.status === 'authenticated' ? { status: 'authenticated', user } : s));
    applyAppearance(user);
  }, []);

  const signOut = useCallback(
    async (remote = true) => {
      const hadSession = tokens.canRefresh;
      tokens.clear();
      setState({ status: 'anonymous', user: null });
      queryClient.clear(); // never leave one person's data in memory for the next
      if (remote && hadSession) {
        try {
          await authApi.logout();
        } catch {
          toast.info(t('errors.localLogout'));
        }
      }
    },
    [queryClient, t, toast],
  );

  // Restore the session on load. A reload reuses this tab's access token; refresh only happens when it has expired.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // Only the surviving mount should start a restore in React Strict Mode.
        await Promise.resolve();
        if (!active) return;
        const result = await bootstrapSession({
          restore: () => tokens.restore(),
          dropAccess: () => tokens.dropAccess(),
          canRefresh: () => tokens.canRefresh,
          getMe: () => meApi.get({ refreshOn401: false }),
          refresh: () => refreshSession(),
        });
        if (!active) return;
        if (result.kind === 'restored') {
          tokens.identify(result.user.id);
          setState({ status: 'authenticated', user: result.user });
          applyAppearance(result.user);
        } else if (result.kind === 'refreshed') {
          signIn(result.auth);
        } else {
          setState(previous => previous.status === 'loading' ? { status: 'anonymous', user: null } : previous);
        }
      } catch (error) {
        if (active) setBootError(error);
      }
    })();
    return () => {
      active = false;
    };
  }, [signIn, attempt]);

  // The API reports a dead refresh token: return to sign-in with an explanation.
  useEffect(
    () =>
      onSessionEnded(() => {
        setState({ status: 'anonymous', user: null });
        queryClient.clear();
        toast.info(t('errors.sessionExpired'));
      }),
    [queryClient, toast, t],
  );

  const value = useMemo(() => ({ ...state, signIn, updateUser, signOut }), [state, signIn, updateUser, signOut]);
  if (bootError) {
    return (
      <main className="connection-recovery">
        <ErrorState message={isTransient(bootError) && bootError.status !== 429
          ? t('errors.restore') : errorMessage(bootError, t)} onRetry={retryBoot} />
        <button className="btn btn-ghost" type="button" onClick={() => {
          setBootError(undefined);
          void signOut();
        }}>{t('nav.signOut')}</button>
      </main>
    );
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** For screens that only render when signed in. */
// eslint-disable-next-line react-refresh/only-export-components
export function useUser(): UserDto {
  const { user } = useAuth();
  if (!user) throw new Error('useUser requires an authenticated user');
  return user;
}
