import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { AuthHeader } from '@/components/layout/AuthLayout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import { loginSchema, twoFactorSchema } from '@/lib/schemas';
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
  const schema = useMemo(() => loginSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { identifier: '', password: '' } });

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
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          login.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t('auth.fields.identifier')}
          autoComplete="username"
          inputMode="email"
          autoFocus
          error={errors.identifier?.message}
          {...register('identifier')}
        />
        <PasswordField
          label={t('auth.fields.password')}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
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
  const schema = useMemo(() => twoFactorSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { code: '' } });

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
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          verify.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t('auth.fields.code')}
          className="input-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          error={errors.code?.message}
          {...register('code')}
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
