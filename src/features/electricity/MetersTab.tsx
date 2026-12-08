import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronRight, Plus, Zap } from 'lucide-react';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { canManage } from '@/lib/roles';
import { usePropertyContext } from '@/features/properties/propertyContext';
import { useLabels } from './labels';
import { useCreateMeter, useMeters } from './queries';
import { meterCreateSchema } from './schemas';

export function MetersTab() {
  const { t } = useTranslation();
  const { property } = usePropertyContext();
  const labels = useLabels();
  const meters = useMeters(property.id);
  const [adding, setAdding] = useState(false);
  const canAdd = canManage(property.myRole);

  const addButton = canAdd && (
    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setAdding(true)}>
      {t('electricity.meters.add')}
    </Button>
  );

  return (
    <div className="stack-lg">
      <div className="section-head">
        <div>
          <h2>{t('electricity.meters.title')}</h2>
          <p className="muted">{t('electricity.meters.subtitle')}</p>
        </div>
        {meters.data && meters.data.length > 0 && addButton}
      </div>

      {meters.isPending ? (
        <ListSkeleton rows={2} />
      ) : meters.isError ? (
        <ErrorState message={errorMessage(meters.error, t)} onRetry={() => void meters.refetch()} />
      ) : meters.data.length === 0 ? (
        <EmptyState
          icon={<Zap size={26} />}
          title={t('electricity.meters.empty.title')}
          body={canAdd ? t('electricity.meters.empty.body') : t('electricity.meters.empty.bodyReadOnly')}
          actions={addButton || undefined}
        />
      ) : (
        <ul className="panel panel-flush rows">
          {meters.data.map((m) => (
            <li key={m.id}>
              <Link to={`/properties/${property.id}/electricity/${m.id}`} className="row-item row-link">
                <span className="device-icon" aria-hidden="true">
                  <Zap size={20} />
                </span>
                <div className="row-main">
                  <strong className="truncate">{m.label}</strong>
                  <span className="muted">
                    {t('electricity.meters.meta', { unit: labels.unit[m.unit], category: labels.category[m.category] })}
                  </span>
                </div>
                <span className={m.billingMode === 'Prepaid' ? 'badge badge-manager' : 'badge badge-viewer'}>
                  {labels.billing[m.billingMode]}
                </span>
                <ChevronRight size={18} className="flip row-chevron" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        title={t('electricity.meters.form.title')}
        description={t('electricity.meters.form.description')}
      >
        <CreateMeterForm propertyId={property.id} onClose={() => setAdding(false)} />
      </Dialog>
    </div>
  );
}

function CreateMeterForm({ propertyId, onClose }: { propertyId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const labels = useLabels();
  const schema = useMemo(() => meterCreateSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { label: '', billingMode: 'Prepaid', unit: 'KiloWattHour', category: 'Household', tierResetDay: '' },
  });
  const create = useCreateMeter(propertyId);
  const billingMode = watch('billingMode');

  // Postpaid meters only measure kWh; keep the choice valid when the mode changes.
  useEffect(() => {
    if (billingMode === 'Postpaid') setValue('unit', 'KiloWattHour');
  }, [billingMode, setValue]);

  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((v) => {
        setFormError(null);
        create.mutate(
          {
            label: v.label.trim(),
            billingMode: v.billingMode,
            unit: v.unit,
            category: v.category,
            tierResetDay: v.tierResetDay ? Number(v.tierResetDay) : undefined,
          },
          {
            onSuccess: (meter) => {
              toast.success(t('electricity.meters.form.done'));
              onClose();
              navigate(`/properties/${propertyId}/electricity/${meter.id}`);
            },
            onError: (err) => {
              if (!applyServerFieldErrors(err, setError, ['label', 'tierResetDay'])) setFormError(errorMessage(err, t));
            },
          },
        );
      })}
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField label={t('electricity.meters.form.label')} hint={t('electricity.meters.form.labelHint')} error={errors.label?.message} {...register('label')} />
      <div className="form-grid">
        <SelectField label={t('electricity.meters.form.billingMode')} {...register('billingMode')}>
          <option value="Prepaid">{labels.billing.Prepaid}</option>
          <option value="Postpaid">{labels.billing.Postpaid}</option>
        </SelectField>
        <SelectField label={t('electricity.meters.form.unit')} error={errors.unit?.message} {...register('unit')}>
          <option value="KiloWattHour">{labels.unit.KiloWattHour}</option>
          {billingMode === 'Prepaid' && <option value="Egp">{labels.unit.Egp}</option>}
          {billingMode === 'Prepaid' && <option value="KiloWattHourAndEgp">{labels.unit.KiloWattHourAndEgp}</option>}
        </SelectField>
      </div>
      <div className="form-grid">
        <SelectField label={t('electricity.meters.form.category')} {...register('category')}>
          <option value="Household">{labels.category.Household}</option>
          <option value="Commercial">{labels.category.Commercial}</option>
          <option value="CodeMeter">{labels.category.CodeMeter}</option>
        </SelectField>
        <TextField
          label={t('electricity.meters.form.tierResetDay')}
          inputMode="numeric"
          dir="ltr"
          className="input-ltr"
          error={errors.tierResetDay?.message}
          {...register('tierResetDay')}
        />
      </div>
      <p className="field-hint">{t('electricity.meters.form.tierResetHint')}</p>
      <Alert tone="info">{t('electricity.meters.form.permanent')}</Alert>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending}>
          {t('electricity.meters.form.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
