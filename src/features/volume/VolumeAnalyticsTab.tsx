import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { AnalyticsParams } from '@/api/types';
import { volumeApi } from '@/api/volume';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { MeterAnalyticsSummary } from '@/features/analytics/MeterAnalyticsSummary';
import { useFormat } from '@/hooks/useFormat';
import { toLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { useVolumeMeter, volumeKeys } from './VolumeMeters';

const MAX_RANGE_MS = 365 * 24 * 60 * 60 * 1000;

export function VolumeAnalyticsTab() {
  const { utility, meter } = useVolumeMeter();
  return <VolumeAnalytics key={`${utility}:${meter.id}`} />;
}

function VolumeAnalytics() {
  const { t } = useTranslation();
  const { utility, meter } = useVolumeMeter();
  const fmt = useFormat();
  const [dates, setDates] = useState<AnalyticsParams>();
  const [range, setRange] = useState<AnalyticsParams>();
  const [rangeError, setRangeError] = useState<'required' | 'invalid' | 'tooLong'>();
  const key = volumeKeys.analytics(utility, meter.id);
  const latest = useQuery({
    queryKey: [...key, 'latest'],
    queryFn: () => volumeApi.analytics(utility, meter.id),
  });
  const selected = useQuery({
    queryKey: [...key, range],
    queryFn: () => volumeApi.analytics(utility, meter.id, range),
    enabled: range !== undefined,
  });
  const query = range ? selected : latest;
  const preset = latest.data;
  const presetDates = preset && {
    from: toLocalInput(new Date(preset.from), true),
    to: toLocalInput(new Date(preset.to), true),
  };
  const { from, to } = dates ?? presetDates ?? { from: '', to: '' };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preset || !presetDates) return;
    if (!from || !to) return setRangeError('required');

    // Keep the precise reading timestamps for fields that still match the default.
    const start = new Date(from === presetDates.from ? preset.from : from);
    const end = new Date(to === presetDates.to ? preset.to : to);
    const span = end.getTime() - start.getTime();
    if (!Number.isFinite(span) || span <= 0) return setRangeError('invalid');
    if (span > MAX_RANGE_MS) return setRangeError('tooLong');

    setRangeError(undefined);
    setRange({ from: start.toISOString(), to: end.toISOString() });
  }

  return (
    <div className="stack-lg">
      <section>
        <div className="section-head">
          <div>
            <h2>{t('electricity.analytics.title')}</h2>
            <p className="muted">{t('electricity.analytics.subtitle')}</p>
          </div>
        </div>
        {preset && (
          <form onSubmit={submit} noValidate>
            <div className="filters">
              <TextField label={t('electricity.filters.from')} type="datetime-local" step={1} value={from}
                onChange={(e) => { setDates({ from: e.target.value, to }); setRangeError(undefined); }} />
              <TextField label={t('electricity.filters.to')} type="datetime-local" step={1} value={to}
                onChange={(e) => { setDates({ from, to: e.target.value }); setRangeError(undefined); }} />
              <Button type="submit" loading={selected.isFetching}>{t('volume.calculateAnalytics')}</Button>
              {(dates || range) && (
                <Button type="button" variant="ghost" onClick={() => { setDates(undefined); setRange(undefined); setRangeError(undefined); }}>
                  {t('electricity.analytics.lastMonth')}
                </Button>
              )}
            </div>
            {rangeError ? <p className="field-error" role="alert">{t(rangeError === 'required'
              ? 'electricity.analytics.rangeRequired'
              : rangeError === 'tooLong' ? 'electricity.analytics.rangeTooLong' : 'validation.dateRange')}</p>
              : !range && <p className="field-hint">{t('electricity.analytics.defaultPeriod')}</p>}
          </form>
        )}
      </section>
      {query.isPending && <ListSkeleton rows={2} />}
      {query.isError && <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />}
      {query.data && (
        <MeterAnalyticsSummary summary={query.data} consumption={query.data.consumptionM3}
          tariffApplies={meter.billingMode === 'Postpaid' || meter.unit === 'CubicMeter'}
          formatConsumption={(value) => t('electricity.amount', { value: fmt.number(value), unit: t('volume.units.CubicMeter') })} />
      )}
    </div>
  );
}
