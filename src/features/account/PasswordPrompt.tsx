import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { PasswordField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { optionalPasswordSchema } from '@/lib/schemas';

interface PasswordPromptProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  loading: boolean;
  error: string | null;
  /** Accounts created through Google or Microsoft have no password; they submit it empty. */
  onSubmit: (password: string | null) => void;
}

export function PasswordPrompt({ open, onClose, title, description, ...rest }: PasswordPromptProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description}>
      <PromptForm onClose={onClose} {...rest} />
    </Dialog>
  );
}

function PromptForm({ onClose, confirmLabel, tone = 'primary', loading, error, onSubmit }: Omit<PasswordPromptProps, 'open' | 'title' | 'description'>) {
  const { t } = useTranslation();
  const schema = useMemo(() => optionalPasswordSchema, []);
  type Values = z.infer<typeof schema>;
  const [touched, setTouched] = useState(false);
  const { register, handleSubmit } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '' } });

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((v) => {
        setTouched(true);
        onSubmit(v.password === '' ? null : v.password);
      })}
    >
      {error && touched && <Alert>{error}</Alert>}
      <PasswordField label={t('account.currentPassword')} hint={t('account.passwordOptionalHint')} autoComplete="current-password" {...register('password')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </form>
  );
}
