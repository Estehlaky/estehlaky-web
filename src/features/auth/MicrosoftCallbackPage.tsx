import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import type { Language, LoginResult } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { completeMicrosoftSignIn, SocialError } from '@/auth/social/microsoft';
import { AuthHeader } from '@/components/layout/AuthLayout';
import { Alert } from '@/components/ui/feedback';
import { env } from '@/config/env';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { emailFromToken } from '@/lib/jwt';
import { errorMessage } from '@/lib/errorMessage';

interface Outcome {
  result: LoginResult;
  idToken: string;
}

// A code can be used once. React's strict mode runs effects twice in development, so both runs share one attempt.
let inFlight: { key: string; promise: Promise<Outcome> } | null = null;

function finishSignIn(search: string, language: Language): Promise<Outcome> {
  const key = `${search}|${language}`;
  if (inFlight?.key !== key) {
    inFlight = {
      key,
      promise: (async () => {
        const idToken = await completeMicrosoftSignIn(search, { clientId: env.microsoftClientId, tenantId: env.microsoftTenantId });
        return { result: await authApi.external('microsoft', idToken, language), idToken };
      })(),
    };
  }
  return inFlight.promise;
}

/** Where Microsoft sends the browser back to. Finishes the sign-in, then moves on. */
export function MicrosoftCallbackPage() {
  const { t, i18n } = useTranslation();
  useDocumentTitle(t('auth.social.signingIn'));
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [error, setError] = useState<string | null>(null);
  const language: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'ar';

  useEffect(() => {
    let active = true;
    finishSignIn(search, language)
      .then(({ result, idToken }) => {
        if (!active) return;
        if ('accessToken' in result) {
          signIn(result); // the signed-in route guard then moves the person into the app
        } else {
          // Two-factor is on for this account: continue on the sign-in page, at the code step.
          navigate('/login', {
            replace: true,
            state: { challenge: { id: result.challenge, identifier: emailFromToken(idToken), sentTo: result.sentTo ?? [] } },
          });
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof SocialError ? t(`auth.social.errors.${err.kind}`) : errorMessage(err, t));
      });
    return () => {
      active = false;
    };
  }, [search, language, signIn, navigate, t]);

  return (
    <>
      <AuthHeader title={t('auth.social.signingIn')} subtitle={error ? undefined : t('auth.social.wait')} />
      {error && (
        <>
          <Alert>{error}</Alert>
          <p className="auth-switch">
            <Link to="/login">{t('auth.social.backToSignIn')}</Link>
          </p>
        </>
      )}
    </>
  );
}
