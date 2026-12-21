import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Droplets, Flame, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import type { BillingMode, MeterCategory, PropertyDto } from '@/api/types';
import { volumeApi, type VolumeMeterDto, type VolumeMeterInput, type VolumePeriod, type VolumeUnit, type VolumeUtility } from '@/api/volume';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { errorMessage } from '@/lib/errorMessage';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { canManage } from '@/lib/roles';
import { useLabels } from '@/features/electricity/labels';
import { usePropertyContext } from '@/features/properties/propertyContext';

const CATEGORIES: MeterCategory[] = ['Household', 'Commercial', 'CodeMeter'];
const PERIODS: VolumePeriod[] = ['Day', 'Week', 'Month', 'Year'];
const UNITS: VolumeUnit[] = ['CubicMeter', 'Egp', 'CubicMeterAndEgp'];
const root = ['volume'] as const;
export const volumeKeys = {
  root,
  list: (utility: VolumeUtility, propertyId: string) => [...root, utility, 'property', propertyId] as const,
  meter: (utility: VolumeUtility, meterId: string) => [...root, utility, 'meter', meterId] as const,
  analyticsRoot: (utility: VolumeUtility) => [...root, utility, 'analytics'] as const,
  analytics: (utility: VolumeUtility, meterId: string) => [...volumeKeys.analyticsRoot(utility), meterId] as const,
};

export interface VolumeMeterContext { utility: VolumeUtility; property: PropertyDto; meter: VolumeMeterDto }
export const useVolumeMeter = () => useOutletContext<VolumeMeterContext>();

export function VolumeMetersPage({ utility }: { utility: VolumeUtility }) {
  const { t } = useTranslation();
  const { property } = usePropertyContext();
  const labels = useLabels();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const list = useQuery({ queryKey: volumeKeys.list(utility, property.id), queryFn: () => volumeApi.meters(utility, property.id) });
  const Icon = utility === 'water' ? Droplets : Flame;
  const title = t(utility === 'water' ? 'volume.waterMeters' : 'volume.gasMeters');
  useDocumentTitle(title);

  return (
    <div className="stack-lg">
      <div className="section-head">
        <h2>{title}</h2>
        {canManage(property.myRole) && <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>{t('volume.addMeter')}</Button>}
      </div>
      {list.isPending ? <ListSkeleton rows={2} /> : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={<Icon size={24} />} title={t('volume.noMeters')} body={t('volume.noMetersBody')} />
      ) : (
        <ul className="panel panel-flush rows">
          {list.data.map((meter) => (
            <li key={meter.id}>
              <Link className="row-item row-link" to={meter.id}>
                <span className="device-icon"><Icon size={20} aria-hidden="true" /></span>
                <div className="row-main"><strong>{meter.label}</strong><span>{t(`volume.units.${meter.unit}`)}</span></div>
                <span className="badge badge-viewer">{labels.billing[meter.billingMode]}</span>
                <ChevronRight size={18} className="flip row-chevron" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={adding} onClose={() => setAdding(false)} title={t('volume.addMeter')}>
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
  if (query.isError) return <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />;
  const meter = query.data;
  if (meter.propertyId !== property.id) return <ErrorState message={t('properties.unavailable')} />;

  const tabs = [
    { to: 'readings', label: t('volume.readings') },
    ...(meter.billingMode === 'Prepaid' ? [{ to: 'recharges', label: t('volume.recharges') }] : []),
    { to: `/planning?resource=${meter.id}`, label: t('nav.planning') },
    { to: 'analytics', label: t('electricity.tabs.analytics') },
    { to: 'pricing', label: t('volume.pricing') },
    ...(canManage(property.myRole) ? [{ to: 'settings', label: t('properties.tabs.settings') }] : []),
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
      void client.invalidateQueries({ queryKey: volumeKeys.list(utility, property.id) });
    },
  });
  if (!canManage(property.myRole)) return <ErrorState message={t('errors.forbidden')} />;

  return (
    <section className="panel stack">
      <h3>{t('properties.tabs.settings')}</h3>
      <MeterForm key={meter.version} utility={utility} propertyId={property.id} meter={meter} />
      <div><Button variant="danger" onClick={() => { remove.reset(); setRemoving(true); }}>{t('volume.deleteMeter')}</Button></div>
      <Dialog open={removing} onClose={() => setRemoving(false)} title={t('volume.deleteMeter')} description={t('volume.deleteMeterDescription', { name: meter.label })}>
        {remove.isError && <Alert>{errorMessage(remove.error, t)}</Alert>}
        <DialogActions>
          <Button variant="secondary" onClick={() => setRemoving(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>{t('common.delete')}</Button>
        </DialogActions>
      </Dialog>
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
  const save = useMutation({
    mutationFn: (input: VolumeMeterInput) => meter
      ? volumeApi.updateMeter(utility, meter.id, { label: input.label, tierResetDay: input.tierResetDay, version: meter.version })
      : volumeApi.createMeter(utility, propertyId, input, idem.keyFor(input)),
    onSuccess: (updated) => {
      idem.done();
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
    setProblem(undefined);
    save.mutate({ label: String(fields.get('label')).trim(), billingMode: billing, unit,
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
            <SelectField label={t('volume.unit')} value={unit} onChange={(e) => setUnit(e.target.value as VolumeUnit)}>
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
      <TextField name="resetDay" label={t('volume.resetDay')} hint={meter ? t('volume.resetDayHint') : undefined}
        type="number" min={1} max={28} step={1} defaultValue={meter?.tierResetDay ?? 1} required />
      <DialogActions>
        {onClose && <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>}
        <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
      </DialogActions>
    </form>
  );
}
