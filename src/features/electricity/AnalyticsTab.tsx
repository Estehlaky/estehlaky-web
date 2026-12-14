import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnalyticsParams } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { MeterAnalyticsSummary } from '@/features/analytics/MeterAnalyticsSummary';
import { completedBillingCycle, endOfDayIso, startOfDayIso, todayInput, toLocalDate } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { useAmounts } from './labels';
import { useMeterContext } from './meterContext';
import { useAnalytics } from './queries';

interface DateSelection {
  meterId: string;
  from: string;
  to: string;
  cycle?: { range: AnalyticsParams; monthsBack: number };
}

const MAX_RANGE_MS = 365 * 24 * 60 * 60 * 1000;

export function AnalyticsTab() {
  const { t } = useTranslation();
  const { meter } = useMeterContext();
  const amt = useAmounts(meter);
  const latest = useAnalytics(meter.id);
  const preset = latest.data;
  const [selection, setSelection] = useState<DateSelection | null>(null);
  const custom = selection?.meterId === meter.id ? selection : null;
  const cycle = custom?.cycle;
  const presetFrom = preset ? toLocalDate(new Date(preset.from)) : '';
  const presetTo = preset ? toLocalDate(new Date(preset.to)) : '';
  const from = custom?.from ?? presetFrom;
  const to = custom?.to ?? presetTo;

  const params = useMemo(() => {
    if (custom?.cycle) return custom.cycle.range;
    if (!custom?.from || !custom.to || !preset || custom.from > custom.to) return undefined;

    return {
      // Keep the reading-aligned instant when the person leaves either preset date in place.
      from: custom.from === presetFrom ? preset.from : startOfDayIso(custom.from),
      to: custom.to === presetTo ? preset.to : custom.to === todayInput() ? new Date().toISOString() : endOfDayIso(custom.to),
    };
  }, [custom, preset, presetFrom, presetTo]);

  let rangeError: string | undefined;
  if (custom) {
    if (!from || !to) rangeError = t('electricity.analytics.rangeRequired');
    else if (!params) rangeError = t('validation.dateRange');
    else {
      const span = Date.parse(params.to) - Date.parse(params.from);
      if (span <= 0) rangeError = t('validation.dateRange');
      else if (span > MAX_RANGE_MS) rangeError = t('electricity.analytics.rangeTooLong');
    }
  }

  const selected = useAnalytics(meter.id, params, params !== undefined && !rangeError);
  const query = custom ? selected : latest;
  const summary = rangeError ? undefined : query.data;
  const tariffApplies = meter.billingMode === 'Postpaid' || meter.unit === 'KiloWattHour';

  const selectCycle = (monthsBack: number) => {
    if (!preset) return;
    const range = completedBillingCycle(preset.to, meter.tierResetDay, monthsBack);
    setSelection({
      meterId: meter.id,
      from: toLocalDate(new Date(range.from)),
      to: toLocalDate(new Date(range.to)),
      cycle: { range, monthsBack },
    });
  };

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
          <>
            <div className="filters">
              <TextField label={t('electricity.filters.from')} type="date" value={from} max={to || todayInput()}
                onChange={(e) => setSelection({ meterId: meter.id, from: e.target.value, to })} />
              <TextField label={t('electricity.filters.to')} type="date" value={to} min={from || undefined} max={todayInput()}
                onChange={(e) => setSelection({ meterId: meter.id, from, to: e.target.value })} />
              {cycle ? (
                <>
                  <Button variant="ghost" onClick={() => selectCycle(cycle.monthsBack + 1)}>
                    {t('electricity.analytics.earlierCycle')}
                  </Button>
                  {cycle.monthsBack > 0 && (
                    <Button variant="ghost" onClick={() => selectCycle(cycle.monthsBack - 1)}>
                      {t('electricity.analytics.laterCycle')}
                    </Button>
                  )}
                </>
              ) : (
                <Button variant="ghost" onClick={() => selectCycle(0)}>
                  {t('electricity.analytics.latestCompletedCycle')}
                </Button>
              )}
              {custom && (
                <Button variant="ghost" onClick={() => setSelection(null)}>
                  {t('electricity.analytics.lastMonth')}
                </Button>
              )}
            </div>
            {rangeError ? <p className="field-error">{rangeError}</p>
              : !custom && <p className="field-hint">{t('electricity.analytics.defaultPeriod')}</p>}
          </>
        )}
      </section>

      {!rangeError && query.isPending && <ListSkeleton rows={2} />}
      {!rangeError && query.isError && (
        <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />
      )}
      {summary && (
        <MeterAnalyticsSummary summary={summary} consumption={summary.consumptionKwh}
          formatConsumption={amt.kwh} tariffApplies={tariffApplies} />
      )}
    </div>
  );
}
