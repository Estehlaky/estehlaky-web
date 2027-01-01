import { useOpeningReading } from '@/features/analytics/OpeningReadingFields';
import { MeterCards } from '@/features/dashboard/MeterCards';
import { useEntryIntent } from '@/features/dashboard/useEntryIntent';
import { invalidatePlanning } from '@/api/derivedCache';
import { isTransient } from '@/api/errors';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import type { BillingMode, MeterCategory } from '@/api/types';
import { volumeApi, type VolumeMeterDto, type VolumeMeterInput, type VolumePeriod, type VolumeUnit, type VolumeUtility } from '@/api/volume';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { errorMessage } from '@/lib/errorMessage';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { useLabels } from '@/features/electricity/labels';
import { usePropertyContext } from '@/features/properties/propertyContext';
import { useVolumeMeter, type VolumeMeterContext } from './volumeContext';
import { volumeKeys } from './volumeKeys';

const CATEGORIES: MeterCategory[] = ['Household', 'Commercial', 'CodeMeter'];
const PERIODS: VolumePeriod[] = ['Day', 'Week', 'Month', 'Year'];
const UNITS: VolumeUnit[] = ['CubicMeter', 'Egp', 'CubicMeterAndEgp'];

export function VolumeMetersPage({ utility }: { utility: VolumeUtility }) {
  const { t } = useTranslation();
  const { property } = usePropertyContext();
  const navigate = useNavigate();
  const title = t(utility === 'water' ? 'volume.waterMeters' : 'volume.gasMeters');
  useDocumentTitle(title);
  const canAdd = property.actions?.includes('ManageMeters');
  const initial = useEntryIntent('addMeter');
  const [adding, setAdding] = useState(!!canAdd && initial);
  return (
    <div className="stack-lg">
      <MeterCards utility={utility} propertyId={property.id} add={canAdd ? () => setAdding(true) : undefined} />
      <Dialog open={!!canAdd && adding} onClose={() => setAdding(false)} title={t('volume.addMeter')}>
        <MeterForm utility={utility} propertyId={property.id} onClose={() => setAdding(false)} onSaved={(meter) => {
          setAdding(false);
          navigate(`/properties/${property.id}/${utility}/${meter.id}`);
        }} />
      </Dialog>
    </div>
  );
}

export function VolumeMeterLayout({ utility }: { utility: VolumeUtility }) {
  const { t } = useTranslation();
  const { property } = usePropertyContext();
  const { meterId = '' } = useParams();
  const labels = useLabels();
  const query = useQuery({ queryKey: volumeKeys.meter(utility, meterId), queryFn: () => volumeApi.meter(utility, meterId), retry: false });
  useDocumentTitle(query.data?.label);

  if (query.isPending) return <ListSkeleton rows={2} />;
  if (!query.data || (query.isError && !isTransient(query.error))) return <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />;
  const meter = query.data;
  if (meter.propertyId !== property.id) return <ErrorState message={t('properties.unavailable')} />;

  const tabs = [
    { to: 'readings', label: t('volume.readings') },
    ...(meter.billingMode === 'Prepaid' ? [{ to: 'recharges', label: t('volume.recharges') }] : []),
    { to: `/planning?resource=${meter.id}`, label: t('nav.planning') },
    { to: 'analytics', label: t('electricity.tabs.analytics') },
    { to: 'pricing', label: t('volume.pricing') },
    ...(property.actions?.includes('ManageMeters') ? [{ to: 'settings', label: t('properties.tabs.settings') }] : []),
  ];

  return (
    <div className="stack-lg">
      <Link to={`/properties/${property.id}/${utility}`} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" className="flip" />{t(utility === 'water' ? 'volume.waterMeters' : 'volume.gasMeters')}
      </Link>
      <div className="section-head">
        <h2>{meter.label}</h2>
        <div className="row">
          <span className="badge badge-viewer">{labels.billing[meter.billingMode]}</span>
          <span className="badge badge-viewer">{t(`volume.units.${meter.unit}`)}</span>
        </div>
      </div>
      <Tabs items={tabs} label={meter.label} />
      <Outlet key={meter.id} context={{ utility, property, meter } satisfies VolumeMeterContext} />
    </div>
  );
}

export function VolumeMeterSettings() {
  const { t } = useTranslation();
  const { utility, meter, property } = useVolumeMeter();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [removing, setRemoving] = useState(false);
  const remove = useMutation({
    mutationFn: () => volumeApi.deleteMeter(utility, meter.id),
    onSuccess: () => {
      navigate(`/properties/${property.id}/${utility}`, { replace: true });
      client.removeQueries({ queryKey: volumeKeys.meter(utility, meter.id) });
      void invalidatePlanning(client, meter.id, true);
      void client.invalidateQueries({ queryKey: volumeKeys.list(utility, property.id) });
    },
  });
  if (!property.actions?.includes('ManageMeters')) return <ErrorState message={t('errors.forbidden')} />;

  return (
    <section className="panel stack">
      <h3>{t('properties.tabs.settings')}</h3>
      <MeterForm key={meter.version} utility={utility} propertyId={property.id} meter={meter} />
      <div><Button variant="danger" onClick={() => { remove.reset(); setRemoving(true); }}>{t('volume.deleteMeter')}</Button></div>
      <ConfirmDialog
        open={removing} onClose={() => setRemoving(false)} title={t('volume.deleteMeter')} description={t('volume.deleteMeterDescription', { name: meter.label })}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        confirmLabel={t('common.delete')}
        onConfirm={() => remove.mutate()}
      />
    </section>
  );
}

function MeterForm({ utility, propertyId, meter, onClose, onSaved }: {
  utility: VolumeUtility; propertyId: string; meter?: VolumeMeterDto;
  onClose?: () => void; onSaved?: (meter: VolumeMeterDto) => void;
}) {
  const { t } = useTranslation();
  const labels = useLabels();
  const client = useQueryClient();
  const idem = useIdempotencyKey();
  const toast = useToast();
  const [billing, setBilling] = useState<BillingMode>('Prepaid');
  const [unit, setUnit] = useState<VolumeUnit>('CubicMeter');
  const [problem, setProblem] = useState<string>();
  const opening = useOpeningReading(unit, billing === 'Prepaid');
  const save = useMutation({
    mutationFn: (input: VolumeMeterInput) => meter
      ? volumeApi.updateMeter(utility, meter.id, { label: input.label, tierResetDay: input.tierResetDay, version: meter.version })
      : volumeApi.createMeter(utility, propertyId, input, idem.keyFor(input)),
    onSuccess: (updated) => {
      idem.done();
      void invalidatePlanning(client, updated.id, true);
      client.setQueryData(volumeKeys.meter(utility, updated.id), updated);
      void client.invalidateQueries({ queryKey: volumeKeys.list(utility, propertyId) });
      if (meter) {
        void client.invalidateQueries({ queryKey: volumeKeys.analytics(utility, updated.id) });
        toast.success(t('volume.meterSaved'));
      }
      onSaved?.(updated);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const fields = new FormData(event.currentTarget);
    const expected = String(fields.get('expected') ?? '');
    const period = String(fields.get('period') ?? '');
    const expectedValue = parseDecimal(expected);
    if (Boolean(expected.trim()) !== Boolean(period) || (expected.trim() && (!isDecimal(expected) || expectedValue === null || expectedValue > 1_000_000))) {
      setProblem(t('volume.expectedPair'));
      return;
    }
    if (!meter && opening.error) return setProblem(opening.error);
    setProblem(undefined);
    save.mutate({ openingReading: meter ? undefined : opening.reading, label: String(fields.get('label')).trim(), billingMode: billing, unit,
      category: (fields.get('category') ?? 'Household') as MeterCategory, tierResetDay: Number(fields.get('resetDay')),
      expectedConsumptionPeriod: (period || null) as VolumePeriod | null, expectedConsumptionValue: expectedValue });
  }

  return (
    <form className="stack" onSubmit={submit}>
      {problem && <Alert>{problem}</Alert>}
      {save.isError && <Alert>{errorMessage(save.error, t)}</Alert>}
      <TextField name="label" label={t('volume.meterLabel')} defaultValue={meter?.label} maxLength={100} required />
      {!meter && (
        <>
          <div className="filters">
            <SelectField label={t('tariffs.billing')} value={billing} onChange={(e) => {
              const mode = e.target.value as BillingMode;
              setBilling(mode);
              if (mode === 'Postpaid') setUnit('CubicMeter');
            }}>
              <option value="Prepaid">{labels.billing.Prepaid}</option><option value="Postpaid">{labels.billing.Postpaid}</option>
            </SelectField>
            <SelectField label={t('volume.unit')} value={unit}
              hint={billing === 'Prepaid' && unit === 'CubicMeter' ? t('volume.cashUnitHint') : undefined}
              onChange={(e) => setUnit(e.target.value as VolumeUnit)}>
              {(billing === 'Postpaid' ? UNITS.slice(0, 1) : UNITS).map((value) => <option key={value} value={value}>{t(`volume.units.${value}`)}</option>)}
            </SelectField>
            <SelectField name="category" label={t('tariffs.category')}>
              {CATEGORIES.map((value) => <option key={value} value={value}>{labels.category[value]}</option>)}
            </SelectField>
          </div>
          <div className="filters">
            <TextField name="expected" label={t('volume.expectedConsumption')} inputMode="decimal" />
            <SelectField name="period" label={t('volume.period')}>
              <option value="">{t('volume.optional')}</option>
              {PERIODS.map((period) => <option key={period} value={period}>{t(`volume.periods.${period}`)}</option>)}
            </SelectField>
          </div>
        </>
      )}
      {!meter && opening.fields}
      <TextField name="resetDay" label={t('volume.resetDay')} hint={meter ? t('volume.resetDayHint') : undefined}
        type="number" min={1} max={28} step={1} defaultValue={meter?.tierResetDay ?? 1} required />
      <DialogActions>
        {onClose && <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>}
        <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
      </DialogActions>
    </form>
  );
}
