import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import type { Language } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { loadGoogleIdentity, renderGoogleButton } from '@/auth/social/google';
import { SocialError, startMicrosoftSignIn } from '@/auth/social/microsoft';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/feedback';
import { env } from '@/config/env';
import { emailFromToken } from '@/lib/jwt';
import { errorMessage } from '@/lib/errorMessage';
import type { Challenge } from './challenge';

/** At least one provider has a client id in the environment. */
const socialSignInEnabled = env.googleClientId !== '' || env.microsoftClientId !== '';

function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 23 23" aria-hidden="true">
      <path fill="#f25022" d="M1 1h10v10H1z" />
      <path fill="#7fba00" d="M12 1h10v10H12z" />
      <path fill="#00a4ef" d="M1 12h10v10H1z" />
      <path fill="#ffb900" d="M12 12h10v10H12z" />
    </svg>
  );
}

/**
 * "Continue with Google" and "Continue with Microsoft", shown only for the providers whose client id is set in the
 * environment. Both end up as an ID token sent to the API, which validates it and answers like a password sign-in:
 * signed in, or a two-factor step (handed to `onChallenge`).
 */
export function SocialSignIn({ onChallenge, signup = false }: { onChallenge: (challenge: Challenge) => void; signup?: boolean }) {
  const { t, i18n } = useTranslation();
  const { signIn } = useAuth();
  const language: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'ar';
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const external = useMutation({
    mutationFn: (v: { provider: 'google' | 'microsoft'; idToken: string }) => authApi.external(v.provider, v.idToken, language),
    onSuccess: (result, v) => {
      if ('accessToken' in result) signIn(result);
      else onChallenge({ id: result.challenge, identifier: emailFromToken(v.idToken), sentTo: result.sentTo ?? [] });
    },
    onError: (err) => setError(errorMessage(err, t)),
  });

  if (!socialSignInEnabled) return null;

  const microsoft = async () => {
    if (!navigator.onLine) return setError(t('errors.offline'));
    setError(null);
    setStarting(true);
    try {
      await startMicrosoftSignIn({ clientId: env.microsoftClientId, tenantId: env.microsoftTenantId });
    } catch (err) {
      setStarting(false);
      setError(err instanceof SocialError ? t(`auth.social.errors.${err.kind}`) : t('auth.social.errors.exchange'));
    }
  };

  return (
    <div className="social">
      <div className="social-divider" role="separator">
        <span>{t('auth.social.or')}</span>
      </div>
      {error && <Alert>{error}</Alert>}
      {env.googleClientId && (
        <GoogleButton
          clientId={env.googleClientId}
          language={language}
          signup={signup}
          onIdToken={(idToken) => {
            setError(null);
            external.mutate({ provider: 'google', idToken });
          }}
          onFailed={() => setError(t('auth.social.errors.unavailable'))}
        />
      )}
      {env.microsoftClientId && (
        <Button variant="secondary" block icon={<MicrosoftLogo />} loading={starting} onClick={() => void microsoft()}>
          {signup ? t('auth.social.microsoftSignup') : t('auth.social.microsoft')}
        </Button>
      )}
      {external.isPending && (
        <p className="muted" role="status">
          {t('auth.social.signingIn')}
        </p>
      )}
    </div>
  );
}

function GoogleButton({
  clientId,
  language,
  signup,
  onIdToken,
  onFailed,
}: {
  clientId: string;
  language: Language;
  signup: boolean;
  onIdToken: (idToken: string) => void;
  onFailed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  // The latest callbacks, without redrawing Google's button every time a parent re-renders.
  const latest = useRef({ onIdToken, onFailed });
  useEffect(() => {
    latest.current = { onIdToken, onFailed };
  });

  useEffect(() => {
    let active = true;
    loadGoogleIdentity()
      .then(() => {
        if (!active || !host.current) return;
        renderGoogleButton(host.current, {
          clientId,
          locale: language,
          text: signup ? 'signup_with' : 'continue_with',
          width: host.current.clientWidth || 320,
          onIdToken: (token) => latest.current.onIdToken(token),
        });
      })
      .catch(() => {
        if (active) latest.current.onFailed();
      });
    return () => {
      active = false;
    };
  }, [clientId, language, signup]);

  return <div ref={host} className="google-button" />;
}
