import type { AnalyticsFigureDto, PagedResult } from './types';

export const num = (v: unknown): number => Number(v);
export const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export const normalizeAnalyticsFigure = (f: AnalyticsFigureDto): AnalyticsFigureDto => ({
  status: f.status,
  value: numOrNull(f.value),
  estimated: Boolean(f.estimated),
  reason: f.reason ?? null,
  reasonCode: f.reasonCode ?? null,
});

/** The API sends 32-bit integers as numbers (sometimes as strings): always hand the UI plain numbers. */
export function paged<T, U>(p: PagedResult<T>, map: (x: T) => U): PagedResult<U> {
  const pageSize = num(p.pageSize);
  const totalCount = num(p.totalCount);
  return {
    items: p.items.map(map),
    page: num(p.page),
    pageSize,
    totalCount,
    totalPages: p.totalPages !== undefined ? num(p.totalPages) : Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}

/** Builds "?a=1&b=2", skipping empty values. */
export function queryString(params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}
