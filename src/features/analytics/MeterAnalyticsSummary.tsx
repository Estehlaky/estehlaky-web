import { useTranslation } from 'react-i18next';
import type { AnalyticsFigureDto, MeterAnalyticsSummaryDto } from '@/api/types';
import { Alert } from '@/components/ui/feedback';
import { Stat } from '@/components/ui/Stat';
import { useFormat } from '@/hooks/useFormat';

interface Props {
  summary: MeterAnalyticsSummaryDto;
  consumption: AnalyticsFigureDto;
  formatConsumption: (value: number) => string;
  tariffApplies: boolean;
}

export function MeterAnalyticsSummary({ summary, consumption, formatConsumption, tariffApplies }: Props) {
  const { t } = useTranslation();
  const fmt = useFormat();

  const show = (figure: AnalyticsFigureDto, format: (value: number) => string) => {
    const fallback = figure.reason ?? t('electricity.analytics.unavailable');
    const reason = figure.reasonCode
      ? t(`electricity.analytics.reasons.${figure.reasonCode}`, { defaultValue: fallback })
      : figure.reason;
    if (figure.value !== null) return {
      value: format(figure.value),
      hint: figure.estimated ? [t('electricity.analytics.estimated'), reason].filter(Boolean).join(' · ') : undefined,
    };
    return { value: '–', hint: reason ?? fallback };
  };

  return (
    <div className="stack-lg" aria-live="polite">
      <p className="muted">
        {t('electricity.analytics.period', { from: fmt.dateTime(summary.from), to: fmt.dateTime(summary.to) })}
        {tariffApplies && (
          <> {t(summary.periodIsWholeCycle ? 'electricity.analytics.wholeCycle' : 'electricity.analytics.partCycle')}</>
        )}
      </p>
      <div className="stats">
        <Stat label={t('electricity.analytics.consumption')} {...show(consumption, formatConsumption)} />
        <Stat label={t('electricity.analytics.cost')}
          {...show(summary.cost, (value) => t('electricity.amount', { value: fmt.number(value), unit: summary.currency }))} />
      </div>
      {summary.tariffIsVerified === false && <Alert tone="warning">{t('electricity.analytics.unverified')}</Alert>}
    </div>
  );
}
