import { request } from './client';
import { normalizeAnalyticsFigure, num, numOrNull, queryString } from './shared';
import type {
  AnalyticsParams, BillEstimateDto, BillingMode, ConsumptionSummaryDto, CreateTariffInput, MeterCategory,
  SetTariffVerificationInput, TariffDto, TariffFilter, TariffTierDto,
} from './types';

const CATEGORIES: readonly MeterCategory[] = ['Household', 'Commercial', 'CodeMeter'];
const BILLING: readonly BillingMode[] = ['Prepaid', 'Postpaid'];

/** Enums arrive as names or as 1-based numbers; keep the names. */
function enumName<T extends string>(value: unknown, names: readonly T[], fallback: T): T {
  if (typeof value === 'number') return names[value - 1] ?? fallback;
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isInteger(n)) return names[n - 1] ?? fallback;
    return names.find((x) => x.toLowerCase() === value.toLowerCase()) ?? fallback;
  }
  return fallback;
}

const tier = (t: TariffTierDto): TariffTierDto => ({
  order: num(t.order),
  fromKwh: num(t.fromKwh),
  upToKwh: numOrNull(t.upToKwh),
  pricePerKwh: num(t.pricePerKwh),
  serviceFee: num(t.serviceFee),
  pricedFromKwh: num(t.pricedFromKwh),
});

const tariff = (t: TariffDto): TariffDto => ({
  ...t,
  category: enumName(t.category, CATEGORIES, 'Household'),
  billingMode: enumName(t.billingMode, BILLING, 'Prepaid'),
  tiers: [...t.tiers].map(tier).sort((a, b) => a.order - b.order),
});

const base = '/api/v1/electricity';

export const pricingApi = {
  /** Omit the range to let the API select it from the meter's readings. */
  analytics: async (meterId: string, range?: AnalyticsParams, signal?: AbortSignal) => {
    const params = range ? queryString({ from: range.from, to: range.to }) : '';
    const s = await request<ConsumptionSummaryDto>(`${base}/meters/${meterId}/analytics/summary${params}`, { signal });
    return { ...s, consumptionKwh: normalizeAnalyticsFigure(s.consumptionKwh), cost: normalizeAnalyticsFigure(s.cost) };
  },

  /** Every tariff version, newest effective date first. */
  tariffs: async (f: TariffFilter = {}, signal?: AbortSignal) =>
    (await request<TariffDto[]>(`${base}/tariffs${queryString({ category: f.category, billingMode: f.billingMode })}`, { signal })).map(tariff),

  /** The tariff that applied, or applies, at a moment (default now). 404 Tariff.NotFound when there is none. */
  tariffInForce: async (f: TariffFilter, at?: string) =>
    tariff(await request<TariffDto>(`${base}/tariffs/in-force${queryString({ category: f.category, billingMode: f.billingMode, at })}`)),

  /** Administrators only. Needs an Idempotency-Key: one per user action. */
  createTariff: async (input: CreateTariffInput, idempotencyKey: string) =>
    tariff(await request<TariffDto>(`${base}/tariffs`, { method: 'POST', body: input, idempotencyKey })),

  setTariffVerification: async (tariffId: string, input: SetTariffVerificationInput) =>
    tariff(await request<TariffDto>(`${base}/tariffs/${tariffId}/verification`, { method: 'PUT', body: input })),

  /** Prices a number of kWh with the tariff in force when the meter's current billing cycle started. */
  estimate: async (meterId: string, kwh: number) => {
    const e = await request<BillEstimateDto>(`${base}/meters/${meterId}/pricing/estimate${queryString({ kwh })}`);
    return {
      ...e,
      kwh: num(e.kwh),
      energy: num(e.energy),
      serviceFee: num(e.serviceFee),
      total: num(e.total),
      lines: e.lines.map((l) => ({ tier: num(l.tier), kwh: num(l.kwh), pricePerKwh: num(l.pricePerKwh), amount: num(l.amount) })),
    } satisfies BillEstimateDto;
  },
};
