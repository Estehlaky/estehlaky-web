import { useTranslation } from 'react-i18next';
import type {
  ApplianceCategory, BillingMode, ConsumptionUnit, MeterCategory, MeterDto, MeterUnit, Season, SeasonalUse,
} from '@/api/types';
import { useFormat } from '@/hooks/useFormat';

/** Translated labels for every enum. Static keys, so a missing translation is caught at build time. */
export function useLabels() {
  const { t } = useTranslation();
  return {
    billing: { Prepaid: t('electricity.labels.prepaid'), Postpaid: t('electricity.labels.postpaid') } satisfies Record<BillingMode, string>,
    unit: {
      KiloWattHour: t('electricity.labels.kwhLong'),
      CubicMeter: t('electricity.labels.cubicMeter'),
      Egp: t('electricity.labels.egpLong'),
      KiloWattHourAndEgp: t('electricity.labels.kwhAndEgp'),
    } satisfies Record<MeterUnit, string>,
    category: {
      Household: t('electricity.labels.household'),
      Commercial: t('electricity.labels.commercial'),
      CodeMeter: t('electricity.labels.codeMeter'),
    } satisfies Record<MeterCategory, string>,
    appliance: {
      Cooling: t('electricity.labels.cooling'),
      Heating: t('electricity.labels.heating'),
      Lighting: t('electricity.labels.lighting'),
      Kitchen: t('electricity.labels.kitchen'),
      Laundry: t('electricity.labels.laundry'),
      WaterHeating: t('electricity.labels.waterHeating'),
      Entertainment: t('electricity.labels.entertainment'),
      Office: t('electricity.labels.office'),
      Other: t('electricity.labels.other'),
    } satisfies Record<ApplianceCategory, string>,
    consumption: {
      Watt: t('electricity.labels.watt'),
      KwhPerDay: t('electricity.labels.kwhPerDay'),
      KwhPerMonth: t('electricity.labels.kwhPerMonth'),
    } satisfies Record<ConsumptionUnit, string>,
    use: {
      AllYear: t('electricity.labels.allYear'),
      Summer: t('electricity.labels.summer'),
      Winter: t('electricity.labels.winter'),
    } satisfies Record<SeasonalUse, string>,
    season: { Summer: t('electricity.labels.summer'), Winter: t('electricity.labels.winter') } satisfies Record<Season, string>,
  };
}

/** Formats a value with the right unit for a meter: kWh, EGP, or both (kWh first, EGP as the secondary value). */
export function useAmounts(meter: Pick<MeterDto, 'unit'>) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const kwh = t('electricity.labels.kwh');
  const egp = t('electricity.labels.egp');
  const withUnit = (n: number, unit: string) => t('electricity.amount', { value: fmt.number(n), unit });
  return {
    /** The short unit of the main value. */
    unitLabel: meter.unit === 'Egp' ? egp : kwh,
    /** The main value: EGP for EGP-only meters, kWh otherwise. */
    primary: (n: number) => withUnit(n, meter.unit === 'Egp' ? egp : kwh),
    kwh: (n: number) => withUnit(n, kwh),
    egp: (n: number) => withUnit(n, egp),
  };
}
