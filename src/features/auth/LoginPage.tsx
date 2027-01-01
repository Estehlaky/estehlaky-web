import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { AuthHeader } from '@/components/layout/AuthLayout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import type { Challenge } from './challenge';
import { SocialSignIn } from './SocialSignIn';

export function LoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.login.title'));
  // Arrives with a challenge when a Google or Microsoft sign-in needs its two-factor code.
  const arrived = (useLocation().state as { challenge?: Challenge } | null)?.challenge ?? null;
  const [challenge, setChallenge] = useState<Challenge | null>(arrived);
  return challenge ? (
    <TwoFactorStep challenge={challenge} onBack={() => setChallenge(null)} />
  ) : (
    <CredentialsStep onChallenge={setChallenge} />
  );
}

function CredentialsStep({ onChallenge }: { onChallenge: (c: Challenge) => void }) {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  type Values = { identifier: string; password: string };
  const [formError, setFormError] = useState<string | null>(null);

  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});

  const login = useMutation({
    mutationFn: (v: Values) => authApi.login(v.identifier, v.password),
    onSuccess: (result, v) => {
      if ('accessToken' in result) signIn(result);
      else onChallenge({ id: result.challenge, identifier: v.identifier, sentTo: result.sentTo ?? [] });
    },
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  return (
    <>
      <AuthHeader title={t('auth.login.title')} subtitle={t('auth.login.subtitle')} />
      <form
        className="stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (login.isPending) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          setFormError(null);
          const identifier = String(data.get('identifier') ?? '').trim();
          const password = String(data.get('password') ?? '');
          setErrors({
            identifier: identifier ? undefined : t('validation.identifierRequired'),
            password: password ? undefined : t('validation.required'),
          });
          if (!identifier || !password) {
            form.querySelector<HTMLInputElement>(identifier ? '[name=password]' : '[name=identifier]')?.focus();
            return;
          }
          login.mutate({ identifier, password });
        }}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t('auth.fields.identifier')}
          autoComplete="username"
          inputMode="email"
          autoFocus
          name="identifier"
          error={errors.identifier}
          onChange={() => errors.identifier && setErrors(previous => ({ ...previous, identifier: undefined }))}
        />
        <PasswordField
          label={t('auth.fields.password')}
          autoComplete="current-password"
          name="password"
          error={errors.password}
          onChange={() => errors.password && setErrors(previous => ({ ...previous, password: undefined }))}
        />
        <div className="field-aside">
          <Link to="/forgot-password">{t('auth.login.forgot')}</Link>
        </div>
        <Button type="submit" block loading={login.isPending}>
          {t('auth.login.submit')}
        </Button>
      </form>
      <SocialSignIn onChallenge={onChallenge} />
      <p className="auth-switch muted">
        {t('auth.login.noAccount')} <Link to="/register">{t('auth.login.createAccount')}</Link>
      </p>
    </>
  );
}

function TwoFactorStep({ challenge, onBack }: { challenge: Challenge; onBack: () => void }) {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  type Values = { code: string };
  const [formError, setFormError] = useState<string | null>(null);

  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});

  const verify = useMutation({
    mutationFn: (v: Values) => authApi.loginTwoFactor(challenge.identifier, v.code, challenge.id),
    onSuccess: signIn,
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  const channels = challenge.sentTo
    .map((c) => (c === 'email' ? t('auth.twoFactor.email') : c === 'sms' || c === 'phone' ? t('auth.twoFactor.phone') : c))
    .join(t('common.listSeparator'));

  return (
    <>
      <AuthHeader
        title={t('auth.twoFactor.title')}
        subtitle={channels ? t('auth.twoFactor.sentTo', { channels }) : t('auth.twoFactor.subtitle')}
      />
      <form
        className="stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (verify.isPending) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          setFormError(null);
          const code = String(data.get('code') ?? '').trim();
          if (code.length < 4) {
            setErrors({ code: t('validation.code') });
            form.querySelector<HTMLInputElement>('[name=code]')?.focus();
            return;
          }
          setErrors({});
          verify.mutate({ code });
        }}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t('auth.fields.code')}
          className="input-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          name="code"
          error={errors.code}
          onChange={() => errors.code && setErrors(previous => ({ ...previous, code: undefined }))}
        />
        <Button type="submit" block loading={verify.isPending}>
          {t('auth.twoFactor.submit')}
        </Button>
      </form>
      <p className="auth-switch">
        <button type="button" className="link-btn" onClick={onBack}>
          {t('auth.twoFactor.back')}
        </button>
      </p>
    </>
  );
}
