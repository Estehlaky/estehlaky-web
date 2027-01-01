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
  const { t, i18n } = useTranslation();
  const tr = (ar: string, en: string) => i18n.language.startsWith('ar') ? ar : en;
  const fmt = useFormat();
  const ledger = summary.ledger;
  const cash = (v: number) => fmt.number(v) + ' ' + tr('ج.م', 'EGP');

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

  const equivalent = ledger && [ledger.equivalentEgp, ledger.equivalentUnits,
    summary.cost.value == null ? ledger.equivalentSpentEgp : null, ledger.equivalentUsedUnits].some(v => v != null);
  const approximate = tr('تقديري', 'Estimated');
  const noHistory = ledger && !ledger.firstReading;
  const single = ledger && ledger.firstReading && ledger.firstReading === ledger.lastReading;
  const needsBoundary = [summary.cost, consumption].some(f =>
    f.reasonCode === 'MissingStartReading' || f.reasonCode === 'MissingEndReading');
  return (
    <div className="stack-lg" aria-live="polite">
      <p className="muted">
        {t('electricity.analytics.period', { from: fmt.recordTime(summary.from), to: fmt.recordTime(summary.to) })}
        {tariffApplies && (
          <> {t(summary.periodIsWholeCycle ? 'electricity.analytics.wholeCycle' : 'electricity.analytics.partCycle')}</>
        )}
      </p>
      {ledger && (noHistory || needsBoundary) && <Alert tone="info">
        {noHistory ? tr('سجّل رصيد البداية ثم قراءة أخرى في نهاية الفترة. الشحنات وحدها لا تحدد الاستهلاك.',
          'Record a starting balance and another reading at the end. Top-ups alone cannot establish usage.')
          : single ? tr('توجد قراءة واحدة فقط حول هذه الفترة. أضف قراءة بتاريخ مختلف أو اختر فترة تغطيها قراءتان.',
            'Only one reading is available around these dates. Add a second reading or choose dates covered by two readings.')
          : tr('القراءات لا تغطي الفترة بالكامل. اختر تواريخ داخل نطاق القراءات أو أضف القراءة الناقصة.',
            'Readings do not cover the entire period. Choose dates within the recorded range or add the missing reading.')}
        {ledger.firstReading && <> {tr('القراءات المتاحة حول الفترة', 'Readings around this period')} · {fmt.recordTime(ledger.firstReading)}
          {!single && ledger.lastReading && <> – {fmt.recordTime(ledger.lastReading)}</>}</>}
      </Alert>}
      <div className="stats">
        {ledger && ledger.openingEgp != null && <Stat label={tr('رصيد البداية', 'Opening balance')}
          value={cash(ledger.openingEgp)} hint={ledger.openingEstimated ? approximate : undefined} />}
        {ledger && <Stat label={tr('إجمالي الشحنات', 'Total top-ups')} value={cash(ledger.recharged)}
          hint={tr('عدد الشحنات', 'Top-ups') + ' · ' + ledger.rechargeCount} />}
        <Stat label={ledger && !tariffApplies ? tr('صرفت', 'Spent') : t('electricity.analytics.cost')}
          {...(summary.cost.value == null && ledger?.equivalentSpentEgp != null
            ? { value: '≈ ' + cash(ledger.equivalentSpentEgp), hint: approximate }
            : tariffApplies && summary.cost.value != null
              ? { ...show(summary.cost, cash), value: '≈ ' + cash(summary.cost.value),
                  hint: show(summary.cost, cash).hint ?? tr('تقدير حسب تعريفة دورة الفوترة', 'Estimated at billing-cycle rates') }
              : show(summary.cost, cash))} />
        {ledger && !tariffApplies && <Stat label={tr('المتبقي بنهاية الفترة', 'Closing balance')}
          value={ledger.remainingEgp == null ? '—' : cash(ledger.remainingEgp)}
          hint={ledger.remainingEstimated ? approximate : ledger.remainingEgp == null ? tr('تحتاج قراءة نهاية الفترة', 'Closing reading needed') : undefined} />}
        <Stat label={t('electricity.analytics.consumption')}
          {...(consumption.value == null && ledger?.equivalentUsedUnits != null
            ? { value: '≈ ' + formatConsumption(ledger.equivalentUsedUnits), hint: tr('تقدير من المبلغ بالجنيه', 'Estimated from EGP') }
            : show(consumption, formatConsumption))} />
        {ledger && (ledger.remainingUnits != null || ledger.equivalentUnits != null) &&
          <Stat label={tr('الوحدات المتبقية بنهاية الفترة', 'Units left at period end')}
            value={ledger.remainingUnits != null ? (ledger.unitsEstimated ? '≈ ' : '') + formatConsumption(ledger.remainingUnits) : '≈ ' + formatConsumption(ledger.equivalentUnits!)}
            hint={ledger.equivalentEgp != null ? (ledger.unitsEstimated ? approximate + ' · ' : '') + '≈ ' + cash(ledger.equivalentEgp)
              : ledger.unitsEstimated || ledger.equivalentUnits != null ? approximate : undefined} />}
      </div>
      {ledger && !tariffApplies && <p className="field-hint">{tr(
        'الشحنات بعد لحظة البداية وحتى لحظة النهاية. المصروف بالجنيه يساوي رصيد البداية زائد الشحنات ناقص رصيد النهاية. سجّل المبلغ المضاف فعليًا بعد الخصومات.',
        'Top-ups after the start and through the end are counted. Spending is opening balance plus top-ups minus closing balance. Record the credit actually added after deductions.')}</p>}
      {equivalent && <p className="field-hint">{tr(
        '≈ تحويل تقريبي حسب تعريفة نهاية الفترة بدءًا من الشريحة الأولى دون رسوم أو خصومات. قد يختلف عن العداد.',
        '≈ Approximate conversion using the end-date tariff from tier one before fees or deductions. Actual credit may differ.')}</p>}
      {ledger && ledger.rateVerified == null && (tariffApplies || consumption.reasonCode === 'M3NotTracked' || consumption.reasonCode === 'KwhNotTracked') &&
        <p className="field-hint">{tr('التحويل غير متاح لعدم وجود تعريفة سارية.', 'No applicable tariff is available for conversion.')}</p>}
      {(summary.tariffIsVerified === false || (equivalent && ledger.rateVerified === false)) && <Alert tone="warning">{t('electricity.analytics.unverified')}</Alert>}
    </div>
  );
}
