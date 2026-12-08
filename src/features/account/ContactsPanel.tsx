import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { meApi } from '@/api/me';
import { useAuth, useUser } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { PasswordField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { codeSchema, emailChangeSchema } from '@/lib/schemas';
import { meKeys, useTwoFactorStatus } from './queries';

type Kind = 'email' | 'phone';

function VerifiedBadge({ verified }: { verified: boolean }) {
  const { t } = useTranslation();
  return <span className={verified ? 'badge badge-success' : 'badge badge-warning'}>{verified ? t('account.contacts.verified') : t('account.contacts.unverified')}</span>;
}

export function ContactsPanel() {
  const { t } = useTranslation();
  const user = useUser();
  const status = useTwoFactorStatus();
  const [verifying, setVerifying] = useState<Kind | null>(null);
  const [changingEmail, setChangingEmail] = useState(false);

  return (
    <section className="panel">
      <h2>{t('account.contacts.title')}</h2>

      <div className="setting-row">
        <div>
          <strong>{t('auth.fields.email')}</strong>
          <p className="value" dir="ltr">
            {user.email}
          </p>
        </div>
        <div className="row">
          {status.data && <VerifiedBadge verified={status.data.emailConfirmed} />}
          {status.data && !status.data.emailConfirmed && (
            <Button size="sm" variant="secondary" onClick={() => setVerifying('email')}>
              {t('account.contacts.verify')}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setChangingEmail(true)}>
            {t('account.contacts.changeEmail')}
          </Button>
        </div>
      </div>

      <div className="setting-row">
        <div>
          <strong>{t('auth.fields.phone')}</strong>
          {user.phone ? (
            <p className="value" dir="ltr">
              {user.phone}
            </p>
          ) : (
            <p className="muted">{t('account.contacts.noPhone')}</p>
          )}
        </div>
        {user.phone && (
          <div className="row">
            {status.data && <VerifiedBadge verified={status.data.phoneConfirmed} />}
            {status.data && !status.data.phoneConfirmed && (
              <Button size="sm" variant="secondary" onClick={() => setVerifying('phone')}>
                {t('account.contacts.verify')}
              </Button>
            )}
          </div>
        )}
      </div>

      <Dialog
        open={verifying !== null}
        onClose={() => setVerifying(null)}
        title={verifying === 'phone' ? t('account.verify.phoneTitle') : t('account.verify.emailTitle')}
      >
        {verifying && <VerifyBody kind={verifying} onClose={() => setVerifying(null)} />}
      </Dialog>

      <Dialog
        open={changingEmail}
        onClose={() => setChangingEmail(false)}
        title={t('account.changeEmail.title')}
        description={t('account.changeEmail.description')}
      >
        <ChangeEmailBody onClose={() => setChangingEmail(false)} />
      </Dialog>
    </section>
  );
}

/** Step 1 asks the server to send a code; step 2 checks it. */
function VerifyBody({ kind, onClose }: { kind: Kind; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const schema = useMemo(() => codeSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { code: '' } });

  const request = useMutation({
    mutationFn: () => (kind === 'email' ? meApi.requestEmailConfirmation() : meApi.requestPhoneConfirmation()),
    onSuccess: () => setSent(true),
    onError: (err) => setFormError(errorMessage(err, t)),
  });
  const verify = useMutation({
    mutationFn: (v: Values) => (kind === 'email' ? meApi.verifyEmail(v.code) : meApi.verifyPhone(v.code)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: meKeys.twoFactor });
      toast.success(t('account.verify.done'));
      onClose();
    },
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  if (!sent) {
    return (
      <div className="stack">
        {formError && <Alert>{formError}</Alert>}
        <p>{kind === 'email' ? t('account.verify.emailBody') : t('account.verify.phoneBody')}</p>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={request.isPending}
            onClick={() => {
              setFormError(null);
              request.mutate();
            }}
          >
            {t('account.verify.send')}
          </Button>
        </DialogActions>
      </div>
    );
  }

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((v) => {
        setFormError(null);
        verify.mutate(v);
      })}
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField label={t('auth.fields.code')} className="input-code" inputMode="numeric" autoComplete="one-time-code" autoFocus error={errors.code?.message} {...register('code')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={verify.isPending}>
          {t('account.verify.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}

/** Changing the email signs out every device, so the last step explains what happens next. */
function ChangeEmailBody({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { signOut } = useAuth();
  const emailSchema = useMemo(() => emailChangeSchema(t), [t]);
  const confirmSchema = useMemo(() => codeSchema(t), [t]);
  type EmailValues = z.infer<typeof emailSchema>;
  type CodeValues = z.infer<typeof confirmSchema>;
  const [newEmail, setNewEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const emailForm = useForm<EmailValues>({ resolver: zodResolver(emailSchema), defaultValues: { newEmail: '', currentPassword: '' } });
  const codeForm = useForm<CodeValues>({ resolver: zodResolver(confirmSchema), defaultValues: { code: '' } });

  const start = useMutation({
    mutationFn: (v: EmailValues) => meApi.startEmailChange(v.newEmail, v.currentPassword || null),
    onSuccess: (_d, v) => setNewEmail(v.newEmail),
    onError: (err) => setFormError(errorMessage(err, t)),
  });
  const confirm = useMutation({
    mutationFn: (v: CodeValues) => meApi.confirmEmailChange(newEmail ?? '', v.code),
    onSuccess: async () => {
      onClose();
      await signOut(false); // the server ended every session
      toast.success(t('account.changeEmail.done'));
    },
    onError: (err) => setFormError(errorMessage(err, t)),
  });

  if (newEmail === null) {
    return (
      <form
        className="stack"
        noValidate
        onSubmit={emailForm.handleSubmit((v) => {
          setFormError(null);
          start.mutate(v);
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField label={t('account.changeEmail.newEmail')} type="email" autoComplete="email" error={emailForm.formState.errors.newEmail?.message} {...emailForm.register('newEmail')} />
        <PasswordField label={t('account.currentPassword')} hint={t('account.passwordOptionalHint')} autoComplete="current-password" {...emailForm.register('currentPassword')} />
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={start.isPending}>
            {t('account.changeEmail.send')}
          </Button>
        </DialogActions>
      </form>
    );
  }

  return (
    <form
      className="stack"
      noValidate
      onSubmit={codeForm.handleSubmit((v) => {
        setFormError(null);
        confirm.mutate(v);
      })}
    >
      {formError && <Alert>{formError}</Alert>}
      <p>{t('account.changeEmail.codeSent', { email: newEmail })}</p>
      <Alert tone="warning">{t('account.changeEmail.signOutWarning')}</Alert>
      <TextField label={t('auth.fields.code')} className="input-code" inputMode="numeric" autoComplete="one-time-code" autoFocus error={codeForm.formState.errors.code?.message} {...codeForm.register('code')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={confirm.isPending}>
          {t('account.changeEmail.confirm')}
        </Button>
      </DialogActions>
    </form>
  );
}
