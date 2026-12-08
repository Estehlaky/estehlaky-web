import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { joinSchema, propertyNameSchema } from '@/lib/schemas';
import { useAcceptInvitation, useCreateProperty } from './queries';

interface DialogProps {
  open: boolean;
  onClose: () => void;
}

export function CreatePropertyDialog({ open, onClose }: DialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('properties.create.title')} description={t('properties.create.description')}>
      <CreateForm onClose={onClose} />
    </Dialog>
  );
}

function CreateForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const schema = useMemo(() => propertyNameSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '' } });
  const create = useCreateProperty();

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((v) => {
        setFormError(null);
        create.mutate(v.name, {
          onSuccess: (property) => {
            toast.success(t('properties.create.done', { name: property.name }));
            onClose();
            navigate(`/properties/${property.id}`);
          },
          onError: (err) => setFormError(errorMessage(err, t)),
        });
      })}
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField label={t('properties.create.name')} hint={t('properties.create.nameHint')} error={errors.name?.message} {...register('name')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending}>
          {t('properties.create.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}

export function JoinPropertyDialog({ open, onClose }: DialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('properties.join.title')} description={t('properties.join.description')}>
      <JoinForm onClose={onClose} />
    </Dialog>
  );
}

function JoinForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const schema = useMemo(() => joinSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { code: '' } });
  const accept = useAcceptInvitation();

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((v) => {
        setFormError(null);
        accept.mutate(v.code, {
          onSuccess: (property) => {
            toast.success(t('properties.join.done', { name: property.name }));
            onClose();
            navigate(`/properties/${property.id}`);
          },
          onError: (err) => setFormError(errorMessage(err, t)),
        });
      })}
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={t('properties.join.code')}
        className="input-code"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        error={errors.code?.message}
        {...register('code')}
      />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={accept.isPending}>
          {t('properties.join.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
