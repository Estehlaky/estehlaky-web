import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { meApi } from '@/api/me';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/Fields';
import { Alert, Skeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { changePasswordSchema } from '@/lib/schemas';
import { PasswordPrompt } from './PasswordPrompt';
import { meKeys, useTwoFactorStatus } from './queries';

export function SecurityTab() {
  return (
    <div className="stack-lg">
      <ChangePasswordPanel />
      <TwoFactorPanel />
      <DeleteAccountPanel />
    </div>
  );
}

function ChangePasswordPanel() {
  const { t } = useTranslation();
  const toast = useToast();
  const { signOut } = useAuth();
  const schema = useMemo(() => changePasswordSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });

  const change = useMutation({
    mutationFn: (v: Values) => authApi.changePassword(v.currentPassword, v.newPassword),
    onSuccess: async () => {
      await signOut(false); // the API signs out every device, including this one
      toast.success(t('security.password.done'));
    },
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  return (
    <section className="panel">
      <h2>{t('security.password.title')}</h2>
      <p className="muted">{t('security.password.body')}</p>
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          change.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <PasswordField label={t('account.currentPassword')} autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <PasswordField label={t('auth.fields.newPassword')} hint={t('auth.register.passwordHint')} autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
        <PasswordField label={t('auth.fields.confirmPassword')} autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <div>
          <Button type="submit" loading={change.isPending}>
            {t('security.password.submit')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function TwoFactorPanel() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const status = useTwoFactorStatus();
  const [disabling, setDisabling] = useState(false);

  const refresh = () => client.invalidateQueries({ queryKey: meKeys.twoFactor });
  const enable = useMutation({
    mutationFn: () => meApi.enableTwoFactor(),
    onSuccess: async () => {
      await refresh();
      toast.success(t('security.twoFactor.enabled'));
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const disable = useMutation({
    mutationFn: (password: string | null) => meApi.disableTwoFactor(password),
    onSuccess: async () => {
      await refresh();
      setDisabling(false);
      toast.success(t('security.twoFactor.disabled'));
    },
  });

  const data = status.data;
  const canEnable = data ? data.emailConfirmed || data.phoneConfirmed : false;

  return (
    <section className="panel">
      <div className="setting-row">
        <div>
          <h2>{t('security.twoFactor.title')}</h2>
          <p className="muted">{t('security.twoFactor.body')}</p>
        </div>
        {status.isPending ? (
          <Skeleton className="sk-button" />
        ) : data?.enabled ? (
          <div className="row">
            <span className="badge badge-success">{t('security.twoFactor.on')}</span>
            <Button variant="secondary" onClick={() => setDisabling(true)}>
              {t('security.twoFactor.turnOff')}
            </Button>
          </div>
        ) : (
          <div className="row">
            <span className="badge badge-viewer">{t('security.twoFactor.off')}</span>
            <Button onClick={() => enable.mutate()} loading={enable.isPending} disabled={!canEnable}>
              {t('security.twoFactor.turnOn')}
            </Button>
          </div>
        )}
      </div>
      {data && !data.enabled && !canEnable && <Alert tone="info">{t('security.twoFactor.needContact')}</Alert>}

      <PasswordPrompt
        open={disabling}
        onClose={() => {
          disable.reset();
          setDisabling(false);
        }}
        title={t('security.twoFactor.disableTitle')}
        description={t('security.twoFactor.disableBody')}
        confirmLabel={t('security.twoFactor.turnOff')}
        loading={disable.isPending}
        error={disable.isError ? errorMessage(disable.error, t) : null}
        onSubmit={(password) => disable.mutate(password)}
      />
    </section>
  );
}

function DeleteAccountPanel() {
  const { t } = useTranslation();
  const toast = useToast();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: (password: string | null) => meApi.deleteAccount(password),
    onSuccess: async () => {
      setOpen(false);
      await signOut(false);
      toast.info(t('security.delete.done'));
    },
  });

  return (
    <section className="panel danger-zone">
      <div className="setting-row">
        <div>
          <h2>{t('security.delete.title')}</h2>
          <p className="muted">{t('security.delete.body')}</p>
        </div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t('security.delete.action')}
        </Button>
      </div>
      <PasswordPrompt
        open={open}
        onClose={() => {
          remove.reset();
          setOpen(false);
        }}
        title={t('security.delete.confirmTitle')}
        description={t('security.delete.confirmBody')}
        confirmLabel={t('security.delete.action')}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onSubmit={(password) => remove.mutate(password)}
      />
    </section>
  );
}
