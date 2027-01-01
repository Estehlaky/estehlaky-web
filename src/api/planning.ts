import { request } from './client';

export type Budget = {
  amount: number;
  electricity?: number | null;
  water?: number | null;
  gas?: number | null;
  thresholds: number[];
};
export type Result = {
  category: string;
  limit: number;
  spent: number | null;
  projected: number | null;
  remaining: number | null;
  percent: number | null;
  projectedVariance: number | null;
  status: string;
};
type Reading = {
  id: string;
  utility: string;
  through: string | null;
  usage: number | null;
  cost: number | null;
  projection: number | null;
};
export type Report = { month: string; thresholds: number[]; results: Result[]; meters: Reading[] };
export type Advice = {
  label: string;
  utility: string;
  unit: string;
  current: Reading;
  previousMonths: { month: string; usage: number | null; cost: number | null; dailyUsage: number | null }[];
  changePercent: number | null;
  efficiencyScore: number | null;
  daysLeft: number | null;
  dailyTarget: number | null;
  dailySpendingTargetEgp: number | null;
  nextTier: {
    limit: number;
    unitsLeft: number;
    projectedUnits: number;
    unitsToCut: number;
    potentialSavingsEgp: number;
  } | null;
  appliances: { id: string; name: string; estimatedKwh: number | null; review: boolean }[];
  recommendations: string[];
};
const base = '/api/v1/planning';
const budget = (id: string) => base + '/budgets/' + id;
export const planning = {
  history: (id: string, month: string, signal?: AbortSignal) => request<Report[]>(budget(id) + '?through=' + month + '-01&months=6', { signal }),
  save: (id: string, month: string, body: Budget) =>
    request<void>(budget(id) + '/' + month + '-01', { method: 'PUT', body }),
  remove: (id: string, month: string) => request<void>(budget(id) + '/' + month + '-01', { method: 'DELETE' }),
  advice: (id: string, signal?: AbortSignal) => request<Advice>(base + '/meters/' + id + '/recommendations', { signal }),
};
