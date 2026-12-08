import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ellipsis, Pencil, Plug, Plus, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { APPLIANCE_CATEGORIES } from '@/api/electricity';
import type { ApplianceDto, ApplianceInput, MeterDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { normalizeNumber } from '@/lib/numbers';
import { canManage } from '@/lib/roles';
import { useLabels } from './labels';
import { useMeterContext } from './meterContext';
import { useAppliances, useCreateAppliance, useDeleteAppliance, useUpdateAppliance } from './queries';
import { applianceSchema } from './schemas';

export function AppliancesTab() {
  const { t } = useTranslation();
  const { property, meter } = useMeterContext();
  const labels = useLabels();
  const fmt = useFormat();
  const toast = useToast();
  const canEdit = canManage(property.myRole);
  const appliances = useAppliances(meter.id);
  const remove = useDeleteAppliance(meter.id);
  const [editing, setEditing] = useState<{ entry: ApplianceDto | null } | null>(null);
  const [deleting, setDeleting] = useState<ApplianceDto | null>(null);

  const addButton = canEdit && (
    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing({ entry: null })}>
      {t('electricity.appliances.add')}
    </Button>
  );

  return (
    <div className="stack-lg">
      <div className="section-head">
        <div>
          <h2>{t('electricity.appliances.title')}</h2>
          <p className="muted">{t('electricity.appliances.subtitle')}</p>
        </div>
        {appliances.data && appliances.data.length > 0 && addButton}
      </div>

      {appliances.isPending ? (
        <ListSkeleton rows={3} />
      ) : appliances.isError ? (
        <ErrorState message={errorMessage(appliances.error, t)} onRetry={() => void appliances.refetch()} />
      ) : appliances.data.length === 0 ? (
        <EmptyState
          icon={<Plug size={26} />}
          title={t('electricity.appliances.empty.title')}
          body={canEdit ? t('electricity.appliances.empty.body') : t('electricity.appliances.empty.bodyReadOnly')}
          actions={addButton || undefined}
        />
      ) : (
        <ul className="panel panel-flush rows">
          {appliances.data.map((a) => {
            const items: MenuItem[] = canEdit
              ? [
                  { label: t('common.edit'), icon: <Pencil size={16} aria-hidden="true" />, onSelect: () => setEditing({ entry: a }) },
                  { label: t('common.delete'), icon: <Trash2 size={16} aria-hidden="true" />, tone: 'danger', onSelect: () => setDeleting(a) },
                ]
              : [];
            return (
              <li key={a.id} className="row-item">
                <div className="row-main">
                  <div className="row">
                    <strong className="truncate">{a.name}</strong>
                    <span className="badge badge-viewer">{labels.appliance[a.category]}</span>
                  </div>
                  <span className="muted">
                    {t('electricity.appliances.consumes', { value: fmt.number(a.estimatedConsumption), unit: labels.consumption[a.consumptionUnit] })}
                    {a.applianceType ? `, ${a.applianceType}` : ''}
                  </span>
                  <span className="muted">
                    {a.seasonalUse === 'AllYear' ? labels.use.AllYear : t('electricity.appliances.mainlyUsed', { season: labels.use[a.seasonalUse] })}
                    {a.higherConsumptionSeason && a.seasonalDifferencePercent !== null
                      ? `. ${t('electricity.appliances.moreIn', { percent: fmt.number(a.seasonalDifferencePercent), season: labels.season[a.higherConsumptionSeason] })}`
                      : ''}
                  </span>
                </div>
                {items.length > 0 && (
                  <Menu label={t('electricity.appliances.actionsFor', { name: a.name })} trigger={<Ellipsis size={18} aria-hidden="true" />} triggerClassName="icon-btn" items={items} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.entry ? t('electricity.appliances.form.editTitle') : t('electricity.appliances.form.addTitle')}
      >
        {editing && <ApplianceForm meter={meter} entry={editing.entry} onClose={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => { remove.reset(); setDeleting(null); }}
        title={t('electricity.appliances.delete.title', { name: deleting?.name ?? '' })}
        description={t('electricity.appliances.delete.body')}
        confirmLabel={t('common.delete')}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t('electricity.appliances.deleted'));
              setDeleting(null);
            },
          });
        }}
      />
    </div>
  );
}

function ApplianceForm({ meter, entry, onClose }: { meter: MeterDto; entry: ApplianceDto | null; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const labels = useLabels();
  const schema = useMemo(() => applianceSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: entry?.name ?? '',
      category: entry?.category ?? 'Other',
      applianceType: entry?.applianceType ?? '',
      estimatedConsumption: entry ? String(entry.estimatedConsumption) : '',
      consumptionUnit: entry?.consumptionUnit ?? 'Watt',
      seasonalUse: entry?.seasonalUse ?? 'AllYear',
      higherConsumptionSeason: entry?.higherConsumptionSeason ?? '',
      seasonalDifferencePercent: entry?.seasonalDifferencePercent != null ? String(entry.seasonalDifferencePercent) : '',
    },
  });
  const create = useCreateAppliance(meter.id);
  const update = useUpdateAppliance(meter.id);

  const submit = (v: Values) => {
    setFormError(null);
    const input: ApplianceInput = {
      name: v.name.trim(),
      category: v.category,
      applianceType: v.applianceType.trim() || null,
      estimatedConsumption: Number(normalizeNumber(v.estimatedConsumption)),
      consumptionUnit: v.consumptionUnit,
      seasonalUse: v.seasonalUse,
      higherConsumptionSeason: v.higherConsumptionSeason === '' ? null : v.higherConsumptionSeason,
      seasonalDifferencePercent: v.seasonalDifferencePercent === '' ? null : Number(normalizeNumber(v.seasonalDifferencePercent)),
    };
    const handlers = {
      onSuccess: () => {
        toast.success(entry ? t('electricity.appliances.updated') : t('electricity.appliances.saved'));
        onClose();
      },
      onError: (err: unknown) => {
        if (!applyServerFieldErrors(err, setError, ['name', 'applianceType', 'estimatedConsumption', 'seasonalDifferencePercent'])) {
          setFormError(errorMessage(err, t));
        }
      },
    };
    if (entry) update.mutate({ id: entry.id, input, version: entry.version }, handlers);
    else create.mutate(input, handlers);
  };

  return (
    <form className="stack" noValidate onSubmit={handleSubmit(submit)}>
      {formError && <Alert>{formError}</Alert>}
      <TextField label={t('electricity.appliances.form.name')} hint={t('electricity.appliances.form.nameHint')} error={errors.name?.message} {...register('name')} />
      <div className="form-grid">
        <SelectField label={t('electricity.appliances.form.category')} {...register('category')}>
          {APPLIANCE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {labels.appliance[c]}
            </option>
          ))}
        </SelectField>
        <TextField label={t('electricity.appliances.form.type')} hint={t('electricity.appliances.form.typeHint')} dir="ltr" className="input-ltr" error={errors.applianceType?.message} {...register('applianceType')} />
      </div>
      <div className="form-grid">
        <TextField
          label={t('electricity.appliances.form.consumption')}
          inputMode="decimal"
          dir="ltr"
          className="input-ltr"
          error={errors.estimatedConsumption?.message}
          {...register('estimatedConsumption')}
        />
        <SelectField label={t('electricity.appliances.form.unit')} {...register('consumptionUnit')}>
          <option value="Watt">{labels.consumption.Watt}</option>
          <option value="KwhPerDay">{labels.consumption.KwhPerDay}</option>
          <option value="KwhPerMonth">{labels.consumption.KwhPerMonth}</option>
        </SelectField>
      </div>
      <SelectField label={t('electricity.appliances.form.seasonalUse')} {...register('seasonalUse')}>
        <option value="AllYear">{labels.use.AllYear}</option>
        <option value="Summer">{labels.use.Summer}</option>
        <option value="Winter">{labels.use.Winter}</option>
      </SelectField>
      <div className="form-grid">
        <SelectField label={t('electricity.appliances.form.season')} {...register('higherConsumptionSeason')}>
          <option value="">{t('common.none')}</option>
          <option value="Summer">{labels.season.Summer}</option>
          <option value="Winter">{labels.season.Winter}</option>
        </SelectField>
        <TextField
          label={t('electricity.appliances.form.percent')}
          inputMode="decimal"
          dir="ltr"
          className="input-ltr"
          error={errors.seasonalDifferencePercent?.message}
          {...register('seasonalDifferencePercent')}
        />
      </div>
      <p className="field-hint">{t('electricity.appliances.form.seasonHint')}</p>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending || update.isPending}>
          {entry ? t('common.save') : t('electricity.appliances.form.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
