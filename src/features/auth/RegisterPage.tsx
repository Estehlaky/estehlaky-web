import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import type { Language } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { AuthHeader } from '@/components/layout/AuthLayout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { registerSchema } from '@/lib/schemas';
import { SocialSignIn } from './SocialSignIn';

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  useDocumentTitle(t('auth.register.title'));
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const schema = useMemo(() => registerSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { fullName: '', email: '', phone: '', password: '' } });

  const language: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'ar';

  const signUp = useMutation({
    mutationFn: (v: Values) => authApi.register({ ...v, language }),
    onSuccess: signIn,
    onError: (err) => {
      if (!applyServerFieldErrors(err, setError, ['fullName', 'email', 'phone', 'password'])) {
        setFormError(errorMessage(err, t));
      }
    },
  });

  return (
    <>
      <AuthHeader title={t('auth.register.title')} subtitle={t('auth.register.subtitle')} />
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          signUp.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField label={t('auth.fields.fullName')} autoComplete="name" autoFocus error={errors.fullName?.message} {...register('fullName')} />
        <TextField label={t('auth.fields.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField
          label={t('auth.fields.phoneOptional')}
          type="tel"
          autoComplete="tel"
          dir="ltr"
          className="input-ltr"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <PasswordField
          label={t('auth.fields.password')}
          hint={t('auth.register.passwordHint')}
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" block loading={signUp.isPending}>
          {t('auth.register.submit')}
        </Button>
      </form>
      {/* An address that already has an account with two-factor on continues at the code step on the sign-in page. */}
      <SocialSignIn signup onChallenge={(challenge) => navigate('/login', { state: { challenge } })} />
      <p className="auth-switch muted">
        {t('auth.register.haveAccount')} <Link to="/login">{t('auth.register.signIn')}</Link>
      </p>
    </>
  );
}
