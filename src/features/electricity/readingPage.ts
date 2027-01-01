import type { PageParams, PagedResult } from '@/api/types';

export const latest = { page: 1, pageSize: 30 } as const;

/** Only the unfiltered first page can be reconstructed from the chart's newest readings. */
export function readingRequest(params: PageParams) {
  return params.page === 1 && params.pageSize && params.pageSize <= latest.pageSize && !params.from && !params.to
    ? latest : params;
}

export function visibleReadings<T>(data: PagedResult<T>, params: PageParams): PagedResult<T> {
  const size = params.pageSize;
  if (!size || size >= data.pageSize || readingRequest(params) !== latest) return data;
  return {
    ...data,
    items: data.items.slice(0, size),
    pageSize: size,
    totalPages: Math.max(1, Math.ceil(data.totalCount / size)),
  };
}
