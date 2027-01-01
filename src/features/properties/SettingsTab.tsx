import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import type { PropertyDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { isOwner } from '@/lib/roles';
import { propertyNameSchema } from '@/lib/schemas';
import { usePropertyContext } from './propertyContext';
import { useDeleteProperty, useLeaveProperty, useRenameProperty } from './queries';

export function SettingsTab() {
  const { property } = usePropertyContext();
  return (
    <div className="stack-lg">
      {property.actions?.includes('RenameProperty') && <RenamePanel property={property} />}
      {isOwner(property.myRole) ? <DeletePanel property={property} /> : <LeavePanel property={property} />}
    </div>
  );
}

function RenamePanel({ property }: { property: PropertyDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const schema = useMemo(() => propertyNameSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: property.name } });
  const rename = useRenameProperty(property.id);

  // Follow the server: after a save (or a refetch that reveals someone else's rename) show the current name.
  useEffect(() => reset({ name: property.name }), [property.name, reset]);

  return (
    <section className="panel">
      <h2>{t('settings.rename.title')}</h2>
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          // `version` is the concurrency token: the API rejects the rename if someone else changed the property first.
          rename.mutate(
            { name: v.name, version: property.version },
            {
              onSuccess: () => toast.success(t('settings.rename.done')),
              onError: (err) => setFormError(errorMessage(err, t)),
            },
          );
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField label={t('properties.create.name')} error={errors.name?.message} {...register('name')} />
        <div>
          <Button type="submit" loading={rename.isPending} disabled={!isDirty}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function LeavePanel({ property }: { property: PropertyDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const leave = useLeaveProperty(property.id);

  const close = () => {
    leave.reset();
    setOpen(false);
  };

  return (
    <section className="panel danger-zone">
      <div className="setting-row">
        <div>
          <h2>{t('settings.leave.title')}</h2>
          <p className="muted">{t('settings.leave.body')}</p>
        </div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t('settings.leave.action')}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={close}
        title={t('settings.leave.confirmTitle', { name: property.name })}
        description={t('settings.leave.confirmBody')}
        confirmLabel={t('settings.leave.action')}
        tone="danger"
        loading={leave.isPending}
        error={leave.isError ? errorMessage(leave.error, t) : null}
        onConfirm={() =>
          leave.mutate(undefined, {
            onSuccess: () => {
              toast.success(t('settings.leave.done', { name: property.name }));
              navigate('/properties', { replace: true });
            },
          })
        }
      />
    </section>
  );
}

function DeletePanel({ property }: { property: PropertyDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const remove = useDeleteProperty(property.id);

  const close = () => {
    remove.reset();
    setOpen(false);
  };

  return (
    <section className="panel danger-zone">
      <div className="setting-row">
        <div>
          <h2>{t('settings.delete.title')}</h2>
          <p className="muted">{t('settings.delete.body')}</p>
          <p className="muted">{t('settings.delete.ownerNote')}</p>
        </div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t('settings.delete.action')}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={close}
        title={t('settings.delete.confirmTitle', { name: property.name })}
        description={t('settings.delete.confirmBody')}
        confirmLabel={t('settings.delete.action')}
        tone="danger"
        requireText={property.name}
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(t('settings.delete.done', { name: property.name }));
              navigate('/properties', { replace: true });
            },
          })
        }
      />
    </section>
  );
}
