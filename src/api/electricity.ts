import { getPage } from './listPage';
import { request } from './client';
import { num, numOrNull, paged } from './shared';
import type {
  ApplianceCategory, ApplianceDto, ApplianceInput, BillingMode, ConsumptionUnit, CreateMeterInput, MeterCategory,
  MeterDto, MeterUnit, PagedResult, PageParams, ReadingDto, ReadingInput, RechargeDto, RechargeInput, Season, SeasonalUse,
} from './types';

/** Read an enum that may arrive as a name (any casing) or a number; fall back to the safest value. */
function pick<T extends string>(value: unknown, names: readonly T[], byNumber: Record<number, T>, fallback: T): T {
  if (typeof value === 'number' && byNumber[value]) return byNumber[value];
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isInteger(n) && byNumber[n]) return byNumber[n];
    const hit = names.find((x) => x.toLowerCase() === value.toLowerCase());
    if (hit) return hit;
  }
  return fallback;
}

const BILLING: readonly BillingMode[] = ['Prepaid', 'Postpaid'];
const UNITS: readonly MeterUnit[] = ['KiloWattHour', 'CubicMeter', 'Egp', 'KiloWattHourAndEgp'];
const METER_CATEGORIES: readonly MeterCategory[] = ['Household', 'Commercial', 'CodeMeter'];
export const APPLIANCE_CATEGORIES: readonly ApplianceCategory[] = [
  'Cooling', 'Heating', 'Lighting', 'Kitchen', 'Laundry', 'WaterHeating', 'Entertainment', 'Office', 'Other',
];
const CONSUMPTION_UNITS: readonly ConsumptionUnit[] = ['Watt', 'KwhPerDay', 'KwhPerMonth'];
const SEASONAL_USES: readonly SeasonalUse[] = ['AllYear', 'Summer', 'Winter'];
const SEASONS: readonly Season[] = ['Summer', 'Winter'];

const meter = (m: MeterDto): MeterDto => ({
  ...m,
  billingMode: pick(m.billingMode, BILLING, { 1: 'Prepaid', 2: 'Postpaid' }, 'Postpaid'),
  unit: pick(m.unit, UNITS, { 1: 'KiloWattHour', 2: 'CubicMeter', 3: 'Egp', 4: 'KiloWattHourAndEgp' }, 'KiloWattHour'),
  category: pick(m.category, METER_CATEGORIES, { 1: 'Household', 2: 'Commercial', 3: 'CodeMeter' }, 'Household'),
  tierResetDay: num(m.tierResetDay),
});

const appliance = (a: ApplianceDto): ApplianceDto => ({
  ...a,
  category: pick(
    a.category, APPLIANCE_CATEGORIES,
    { 1: 'Cooling', 2: 'Heating', 3: 'Lighting', 4: 'Kitchen', 5: 'Laundry', 6: 'WaterHeating', 7: 'Entertainment', 8: 'Office', 9: 'Other' },
    'Other',
  ),
  consumptionUnit: pick(a.consumptionUnit, CONSUMPTION_UNITS, { 1: 'Watt', 2: 'KwhPerDay', 3: 'KwhPerMonth' }, 'Watt'),
  seasonalUse: pick(a.seasonalUse, SEASONAL_USES, { 1: 'AllYear', 2: 'Summer', 3: 'Winter' }, 'AllYear'),
  higherConsumptionSeason:
    a.higherConsumptionSeason === null || a.higherConsumptionSeason === undefined
      ? null
      : pick<Season>(a.higherConsumptionSeason, SEASONS, { 1: 'Summer', 2: 'Winter' }, 'Summer'),
  estimatedConsumption: num(a.estimatedConsumption),
  seasonalDifferencePercent: numOrNull(a.seasonalDifferencePercent),
});

const reading = (r: ReadingDto): ReadingDto => ({ ...r, value: num(r.value), secondaryValue: numOrNull(r.secondaryValue) });
const recharge = (r: RechargeDto): RechargeDto => ({ ...r, amount: num(r.amount) });

function query(p: PageParams): string {
  const params = new URLSearchParams(); // encodes "+" as %2B, which the API requires for offsets
  if (p.from) params.set('from', p.from);
  if (p.to) params.set('to', p.to);
  if (p.page) params.set('page', String(p.page));
  if (p.pageSize) params.set('pageSize', String(p.pageSize));
  const s = params.toString();
  return s ? `?${s}` : '';
}

const base = '/api/v1/electricity';

export const electricityApi = {
  /* meters */
  meters: (propertyId: string, page: number) =>
    getPage(base + '/properties/' + propertyId + '/meters', page, meter),
  meter: async (id: string) => meter(await request<MeterDto>(`${base}/meters/${id}`)),
  createMeter: async (propertyId: string, input: CreateMeterInput) =>
    meter(await request<MeterDto>(`${base}/properties/${propertyId}/meters`, { method: 'POST', body: input })),
  /** Only the label and the tier reset day can change. */
  updateMeter: async (id: string, input: { label: string; version: string; tierResetDay?: number }) =>
    meter(await request<MeterDto>(`${base}/meters/${id}`, { method: 'PATCH', body: input })),
  removeMeter: (id: string) => request<void>(`${base}/meters/${id}`, { method: 'DELETE' }),

  /* appliances */
  appliances: async (meterId: string) =>
    (await request<ApplianceDto[]>(`${base}/meters/${meterId}/appliances`)).map(appliance),
  createAppliance: async (meterId: string, input: ApplianceInput) =>
    appliance(await request<ApplianceDto>(`${base}/meters/${meterId}/appliances`, { method: 'POST', body: input })),
  updateAppliance: async (id: string, input: ApplianceInput, version: string) =>
    appliance(await request<ApplianceDto>(`${base}/appliances/${id}`, { method: 'PUT', body: { ...input, version } })),
  removeAppliance: (id: string) => request<void>(`${base}/appliances/${id}`, { method: 'DELETE' }),

  /* readings */
  readings: async (meterId: string, params: PageParams = {}) =>
    paged(await request<PagedResult<ReadingDto>>(`${base}/meters/${meterId}/readings${query(params)}`), reading),
  /** The API requires an Idempotency-Key: one per user action, reused only for a safe retry of the same body. */
  createReading: async (meterId: string, input: ReadingInput, idempotencyKey: string) =>
    reading(await request<ReadingDto>(`${base}/meters/${meterId}/readings`, { method: 'POST', body: input, idempotencyKey })),
  updateReading: async (id: string, input: ReadingInput, version: string) =>
    reading(await request<ReadingDto>(`${base}/readings/${id}`, { method: 'PUT', body: { ...input, version } })),
  removeReading: (id: string) => request<void>(`${base}/readings/${id}`, { method: 'DELETE' }),

  /* recharges (prepaid meters) */
  recharges: async (meterId: string, params: PageParams = {}, signal?: AbortSignal) => {
    const data = await request<PagedResult<RechargeDto> & { totalAmountEgp?: number }>(
      `${base}/meters/${meterId}/recharges${query(params)}`, { signal });
    return { ...paged(data, recharge), totalAmountEgp: numOrNull(data.totalAmountEgp) };
  },
  createRecharge: async (meterId: string, input: RechargeInput, idempotencyKey: string) =>
    recharge(await request<RechargeDto>(`${base}/meters/${meterId}/recharges`, { method: 'POST', body: input, idempotencyKey })),
  updateRecharge: async (id: string, input: RechargeInput, version: string) =>
    recharge(await request<RechargeDto>(`${base}/recharges/${id}`, { method: 'PUT', body: { ...input, version } })),
  removeRecharge: (id: string) => request<void>(`${base}/recharges/${id}`, { method: 'DELETE' }),
};
