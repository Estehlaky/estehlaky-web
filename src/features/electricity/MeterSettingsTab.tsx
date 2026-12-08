import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import type { MeterDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { canManage } from '@/lib/roles';
import { useLabels } from './labels';
import { useMeterContext } from './meterContext';
import { useDeleteMeter, useUpdateMeter } from './queries';
import { meterEditSchema } from './schemas';

export function MeterSettingsTab() {
  const { t } = useTranslation();
  const { property, meter } = useMeterContext();
  const labels = useLabels();
  const canEdit = canManage(property.myRole);

  return (
    <div className="stack-lg">
      <section className="panel">
        <h2>{t('electricity.settings.fixedTitle')}</h2>
        <dl className="facts">
          <div>
            <dt className="muted">{t('electricity.meters.form.billingMode')}</dt>
            <dd>{labels.billing[meter.billingMode]}</dd>
          </div>
          <div>
            <dt className="muted">{t('electricity.meters.form.unit')}</dt>
            <dd>{labels.unit[meter.unit]}</dd>
          </div>
          <div>
            <dt className="muted">{t('electricity.meters.form.category')}</dt>
            <dd>{labels.category[meter.category]}</dd>
          </div>
        </dl>
        <p className="muted">{t('electricity.settings.fixedBody')}</p>
      </section>

      {canEdit ? (
        <>
          <EditPanel meter={meter} />
          <DeletePanel meter={meter} propertyId={property.id} />
        </>
      ) : (
        <Alert tone="info">{t('electricity.settings.readOnly')}</Alert>
      )}
    </div>
  );
}

function EditPanel({ meter }: { meter: MeterDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const schema = useMemo(() => meterEditSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { label: meter.label, tierResetDay: String(meter.tierResetDay) } });
  const update = useUpdateMeter(meter.id);

  useEffect(() => reset({ label: meter.label, tierResetDay: String(meter.tierResetDay) }), [meter.label, meter.tierResetDay, meter.version, reset]);

  return (
    <section className="panel">
      <h2>{t('electricity.settings.editTitle')}</h2>
      <form
        className="stack"
        noValidate
        onSubmit={handleSubmit((v) => {
          setFormError(null);
          // `version` is the concurrency token: the API answers 409 if someone else changed the meter first.
          update.mutate(
            { label: v.label.trim(), version: meter.version, tierResetDay: v.tierResetDay ? Number(v.tierResetDay) : undefined },
            {
              onSuccess: () => toast.success(t('electricity.settings.saved')),
              onError: (err) => {
                if (!applyServerFieldErrors(err, setError, ['label', 'tierResetDay'])) setFormError(errorMessage(err, t));
              },
            },
          );
        })}
      >
        {formError && <Alert>{formError}</Alert>}
        <TextField label={t('electricity.meters.form.label')} error={errors.label?.message} {...register('label')} />
        <TextField
          label={t('electricity.meters.form.tierResetDay')}
          hint={t('electricity.meters.form.tierResetHint')}
          inputMode="numeric"
          dir="ltr"
          className="input-ltr"
          error={errors.tierResetDay?.message}
          {...register('tierResetDay')}
        />
        <div>
          <Button type="submit" loading={update.isPending} disabled={!isDirty}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function DeletePanel({ meter, propertyId }: { meter: MeterDto; propertyId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const remove = useDeleteMeter(meter.id);

  return (
    <section className="panel danger-zone">
      <div className="setting-row">
        <div>
          <h2>{t('electricity.settings.delete.title')}</h2>
          <p className="muted">{t('electricity.settings.delete.body')}</p>
        </div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t('electricity.settings.delete.action')}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => { remove.reset(); setOpen(false); }}
        title={t('electricity.settings.delete.confirmTitle', { name: meter.label })}
        description={t('electricity.settings.delete.confirmBody')}
        confirmLabel={t('electricity.settings.delete.action')}
        tone="danger"
        requireText={meter.label}
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(t('electricity.settings.delete.done', { name: meter.label }));
              navigate(`/properties/${propertyId}/electricity`, { replace: true });
            },
          })
        }
      />
    </section>
  );
}
