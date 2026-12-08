import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { AuthHeader } from '@/components/layout/AuthLayout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import { forgotSchema, resetSchema } from '@/lib/schemas';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.forgot.title'));
  const [identifier, setIdentifier] = useState<string | null>(null);
  return identifier ? (
    <ResetStep identifier={identifier} onRestart={() => setIdentifier(null)} />
  ) : (
    <RequestStep onSent={setIdentifier} />
  );
}

function RequestStep({ onSent }: { onSent: (identifier: string) => void }) {
  const { t } = useTranslation();
  const schema = useMemo(() => forgotSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { identifier: '' } });

  const send = useMutation({
    mutationFn: (v: Values) => authApi.forgotPassword(v.identifier),
    onSuccess: (_data, v) => onSent(v.identifier.trim()),
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  return (
    <>
      <AuthHeader title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')} />
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          send.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField label={t('auth.fields.identifier')} autoComplete="username" autoFocus error={errors.identifier?.message} {...register('identifier')} />
        <Button type="submit" block loading={send.isPending}>
          {t('auth.forgot.send')}
        </Button>
      </form>
      <p className="auth-switch">
        <Link to="/login">{t('auth.forgot.backToSignIn')}</Link>
      </p>
    </>
  );
}

function ResetStep({ identifier, onRestart }: { identifier: string; onRestart: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const schema = useMemo(() => resetSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { otp: '', newPassword: '', confirmPassword: '' } });

  const reset = useMutation({
    mutationFn: (v: Values) => authApi.resetPassword(identifier, v.otp, v.newPassword),
    onSuccess: () => {
      toast.success(t('auth.reset.done'));
      navigate('/login', { replace: true });
    },
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  const resend = useMutation({
    mutationFn: () => authApi.forgotPassword(identifier),
    onSuccess: () => toast.success(t('auth.reset.resent')),
    onError: (err) => toast.error(errorMessage(err, t)),
  });

  return (
    <>
      <AuthHeader title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle', { identifier })} />
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          reset.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t('auth.fields.code')}
          className="input-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          error={errors.otp?.message}
          {...register('otp')}
        />
        <PasswordField
          label={t('auth.fields.newPassword')}
          hint={t('auth.register.passwordHint')}
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <PasswordField
          label={t('auth.fields.confirmPassword')}
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" block loading={reset.isPending}>
          {t('auth.reset.submit')}
        </Button>
      </form>
      <p className="auth-switch row row-center">
        <button type="button" className="link-btn" onClick={() => resend.mutate()} disabled={resend.isPending}>
          {t('auth.reset.resend')}
        </button>
        <button type="button" className="link-btn" onClick={onRestart}>
          {t('auth.reset.change')}
        </button>
      </p>
    </>
  );
}
