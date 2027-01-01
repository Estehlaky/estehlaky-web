import { getPage } from './listPage';
import { request } from './client';
import { normalizeAnalyticsFigure, queryString } from './shared';
import type {
  AnalyticsParams, BillingMode, OpeningReading, CreateTariffInput, MeterCategory, PagedResult, PageParams, ReadingDto, RechargeDto,
  SetTariffVerificationInput, TariffDto, TariffFilter, VolumeConsumptionSummaryDto,
} from './types';

export type VolumeUtility = 'water' | 'gas';
export type VolumeUnit = 'CubicMeter' | 'Egp' | 'CubicMeterAndEgp';
export type VolumePeriod = 'Day' | 'Week' | 'Month' | 'Year';

export interface VolumeMeterInput {
  openingReading?: OpeningReading;
  label: string;
  billingMode: BillingMode;
  unit: VolumeUnit;
  category: MeterCategory;
  tierResetDay: number;
  expectedConsumptionPeriod: VolumePeriod | null;
  expectedConsumptionValue: number | null;
}

export interface VolumeMeterDto extends Omit<VolumeMeterInput, 'openingReading'> {
  id: string;
  propertyId: string;
  version: string;
  createdAt: string;
}

export type VolumeReadingInput = Pick<ReadingDto, 'value' | 'secondaryValue' | 'observedAt' | 'isMeterReset' | 'note'>;
export type VolumeRechargeInput = Pick<RechargeDto, 'amount' | 'occurredAt' | 'note'>;

export interface VolumeTariffDto extends TariffDto {
  name: string;
}

export interface VolumeEstimateDto {
  tariffName: string;
  tariffId: string;
  tariffIsVerified: boolean;
  consumptionM3: number;
  cycleStart: string;
  cycleEnd: string;
  energyCost: number;
  serviceFee: number;
  total: number;
  lines: { tierOrder: number; kwh: number; pricePerKwh: number; amount: number }[];
}

type ApiVolumeTariff = Omit<VolumeTariffDto, 'note'> & { sourceNote: string | null };
const tariff = ({ sourceNote, ...version }: ApiVolumeTariff): VolumeTariffDto => ({ ...version, note: sourceNote });
const base = (utility: VolumeUtility) => `/api/v1/${utility}`;
const meter = (utility: VolumeUtility, id: string) => `${base(utility)}/meters/${id}`;
const propertyMeters = (utility: VolumeUtility, id: string) => `${base(utility)}/properties/${id}/meters`;
const tariffs = (utility: VolumeUtility) => `${base(utility)}/tariffs`;
const filter = (f: TariffFilter, at?: string) => queryString({ category: f.category, billingMode: f.billingMode, at });
const recordQuery = (p: PageParams) => queryString({ page: p.page, pageSize: p.pageSize, from: p.from, to: p.to });

export const volumeApi = {
  meters: (u: VolumeUtility, propertyId: string, page: number) =>
    getPage<VolumeMeterDto>(propertyMeters(u, propertyId), page),
  meter: (u: VolumeUtility, id: string) => request<VolumeMeterDto>(meter(u, id)),
  createMeter: (u: VolumeUtility, propertyId: string, body: VolumeMeterInput, idempotencyKey: string) =>
    request<VolumeMeterDto>(propertyMeters(u, propertyId), { method: 'POST', body, idempotencyKey }),
  updateMeter: (u: VolumeUtility, id: string, body: Pick<VolumeMeterDto, 'label' | 'tierResetDay' | 'version'>) =>
    request<VolumeMeterDto>(meter(u, id), { method: 'PATCH', body }),
  deleteMeter: (u: VolumeUtility, id: string) => request<void>(meter(u, id), { method: 'DELETE' }),

  readings: (u: VolumeUtility, id: string, p: PageParams) => request<PagedResult<ReadingDto>>(`${meter(u, id)}/readings${recordQuery(p)}`),
  recharges: (u: VolumeUtility, id: string, p: PageParams) => request<PagedResult<RechargeDto> & { totalAmountEgp?: number }>(`${meter(u, id)}/recharges${recordQuery(p)}`),
  createReading: (u: VolumeUtility, id: string, body: VolumeReadingInput, idempotencyKey: string) =>
    request<ReadingDto>(`${meter(u, id)}/readings`, { method: 'POST', body, idempotencyKey }),
  updateReading: (u: VolumeUtility, id: string, body: VolumeReadingInput & { version: string }) =>
    request<ReadingDto>(`${base(u)}/readings/${id}`, { method: 'PUT', body }),
  createRecharge: (u: VolumeUtility, id: string, body: VolumeRechargeInput, idempotencyKey: string) =>
    request<RechargeDto>(`${meter(u, id)}/recharges`, { method: 'POST', body, idempotencyKey }),
  updateRecharge: (u: VolumeUtility, id: string, body: VolumeRechargeInput & { version: string }) =>
    request<RechargeDto>(`${base(u)}/recharges/${id}`, { method: 'PUT', body }),
  deleteRecord: (u: VolumeUtility, kind: 'readings' | 'recharges', id: string) =>
    request<void>(`${base(u)}/${kind}/${id}`, { method: 'DELETE' }),

  estimate: (u: VolumeUtility, id: string, consumptionM3: number, at?: string) =>
    request<VolumeEstimateDto>(`${meter(u, id)}/pricing/estimate${queryString({ consumptionM3, at })}`),
  analytics: async (u: VolumeUtility, id: string, range?: AnalyticsParams, signal?: AbortSignal) => {
    const s = await request<VolumeConsumptionSummaryDto>(`${meter(u, id)}/analytics/summary${queryString({ from: range?.from, to: range?.to })}`, { signal });
    return { ...s, consumptionM3: normalizeAnalyticsFigure(s.consumptionM3), cost: normalizeAnalyticsFigure(s.cost) };
  },
  tariffs: async (u: VolumeUtility, f: TariffFilter, signal?: AbortSignal) => (await request<ApiVolumeTariff[]>(`${tariffs(u)}${filter(f)}`, { signal })).map(tariff),
  tariffInForce: async (u: VolumeUtility, f: TariffFilter) => tariff(await request<ApiVolumeTariff>(`${tariffs(u)}/current${filter(f)}`)),
  createTariff: async (u: VolumeUtility, name: string, { note, ...input }: CreateTariffInput, idempotencyKey: string) =>
    tariff(await request<ApiVolumeTariff>(tariffs(u), { method: 'POST', body: { ...input, name, sourceNote: note }, idempotencyKey })),
  setTariffVerification: async (u: VolumeUtility, id: string, body: SetTariffVerificationInput) =>
    tariff(await request<ApiVolumeTariff>(`${tariffs(u)}/${id}/verification`, { method: 'PUT', body })),
};
