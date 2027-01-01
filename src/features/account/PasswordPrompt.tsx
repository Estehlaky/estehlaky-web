import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PasswordField } from '@/components/ui/Fields';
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

export function PasswordPrompt({ open, ...props }: PasswordPromptProps) {
  return open ? <PromptForm {...props} /> : null;
}

function PromptForm({ loading, error, onSubmit, ...props }: Omit<PasswordPromptProps, 'open'>) {
  const { t } = useTranslation();
  const schema = useMemo(() => optionalPasswordSchema, []);
  type Values = z.infer<typeof schema>;
  const [touched, setTouched] = useState(false);
  const { register, handleSubmit } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '' } });

  const submit = handleSubmit((v) => {
    if (loading) return;
    setTouched(true);
    onSubmit(v.password === '' ? null : v.password);
  });

  return (
    <ConfirmDialog {...props} open loading={loading} error={touched ? error : null} onConfirm={() => void submit()}>
      <form noValidate onSubmit={submit}>
        <PasswordField label={t('account.currentPassword')} hint={t('account.passwordOptionalHint')}
          autoComplete="current-password" disabled={loading} {...register('password')} />
      </form>
    </ConfirmDialog>
  );
}
