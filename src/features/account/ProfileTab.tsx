import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { meApi } from '@/api/me';
import { useAuth, useUser } from '@/auth/AuthContext';
import { CopyButton } from '@/components/ui/CopyButton';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { normalizePhone } from '@/lib/phone';
import { applyAppearance, rememberChoice, themeName } from '@/lib/appearance';
import { profileSchema } from '@/lib/schemas';
import { ContactsPanel } from './ContactsPanel';

export function ProfileTab() {
  const { t } = useTranslation();
  const user = useUser();
  const { signIn, updateUser } = useAuth();
  const toast = useToast();
  const schema = useMemo(() => profileSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user.fullName ?? '',
      phoneNumber: user.phone ?? '',
      theme: themeName(user.theme),
      language: user.preferredLanguage === 'en' ? 'en' : 'ar',
    },
  });

  const save = useMutation({
    mutationFn: (v: Values) =>
      // An empty string clears the phone number; the API only accepts it without spaces or dashes.
      meApi.updateProfile({ fullName: v.fullName, phoneNumber: normalizePhone(v.phoneNumber), language: v.language, theme: v.theme }),
    onSuccess: (result, v) => {
      // Saving a name or phone must leave the browser's local display choices intact.
      if (v.language !== user.preferredLanguage) rememberChoice(user.id, 'language');
      if (v.theme !== themeName(user.theme)) rememberChoice(user.id, 'theme');
      // The API documents a token pair but returns just the user; accept either so a session is never corrupted.
      if ('accessToken' in result) signIn(result);
      else updateUser(result);
      reset({ ...v, phoneNumber: normalizePhone(v.phoneNumber) });
      toast.success(t('account.profile.saved'));
    },
    onError: (err) => {
      if (!applyServerFieldErrors(err, setError, ['fullName', 'phoneNumber', 'language', 'theme'])) setFormError(errorMessage(err, t));
    },
  });

  return (
    <div className="stack-lg">
      <section className="panel">
        <h2>{t('account.profile.title')}</h2>
        <div className="row"><span>{t('nav.accountId')}</span><bdi className="muted">{user.id}</bdi><CopyButton value={user.id}/></div>
        <form
          className="stack"
          noValidate
          onSubmit={handleSubmit((v) => {
            setFormError(null);
            save.mutate(v);
          })}
        >
          {formError && <Alert>{formError}</Alert>}
          <TextField label={t('auth.fields.fullName')} autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
          <TextField
            label={t('auth.fields.phone')}
            type="tel"
            autoComplete="tel"
            dir="ltr"
            className="input-ltr"
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
          <SelectField label={t('account.profile.language')} error={errors.language?.message} hint={t('account.profile.languageHint')} {...register('language')}>
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </SelectField>
          <SelectField label={t('account.profile.appearance')} hint={t('account.profile.appearanceHint')}
            error={errors.theme?.message} {...register('theme')}>
            <option value="system">{t('account.profile.system')}</option>
            <option value="light">{t('account.profile.light')}</option>
            <option value="dark">{t('account.profile.dark')}</option>
          </SelectField>
          <div className="row">
            <Button type="submit" loading={save.isPending} disabled={!isDirty}>
              {t('common.save')}
            </Button>
            <Button variant="ghost" disabled={save.isPending} onClick={() => {
              rememberChoice(user.id, 'language');
              rememberChoice(user.id, 'theme');
              applyAppearance(user);
            }}>{t('account.profile.useDefaults')}</Button>
          </div>
        </form>
      </section>

      <ContactsPanel />
    </div>
  );
}
