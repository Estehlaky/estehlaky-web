import { isTransient } from './errors.ts';

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

// Only shared reference data gets a full day. Private reports continue to recheck access on return.
export const catalogPolicy = {
  staleTime: day,
  gcTime: day,
  refetchOnWindowFocus: true,
  // Reopening a fresh list after 23 hours must not start a new 24-hour countdown.
  refetchInterval: ({ state }: { state: { dataUpdatedAt: number; status: string } }) => {
    if (!state.dataUpdatedAt || state.status === 'error') return false;
    return Math.min(day, Math.max(1000, state.dataUpdatedAt + day - Date.now()));
  },
  refetchIntervalInBackground: false,
};

export function reportPolicy(historical: boolean) {
  return {
    staleTime: historical ? 12 * hour : 5 * minute,
    gcTime: historical ? hour : 15 * minute,
    refetchOnMount: 'always' as const,
    refetchOnWindowFocus: 'always' as const,
  };
}

export function closedRange(range?: { from: string; to: string }) {
  return !!range && Date.parse(range.to) < Date.parse(new Date().toISOString().slice(0, 10));
}

// Preserve the previous view for temporary network failures only. Hide it on access errors.
export function canDisplay(query: { error: unknown }) {
  return !query.error || isTransient(query.error);
}

export function tariffAffected([key, type, group, detail]: readonly unknown[], utility: string) {
  if (key === 'properties' && type === 'overview') return true;
  if (key === 'tariffs') return group === utility;
  if (key === 'electricity') return utility === key && (detail === 'analytics' || detail === 'estimate');
  if (key === 'volume') return type === utility && group === 'analytics';
  return key === 'budgets' || key === 'advice';
}
