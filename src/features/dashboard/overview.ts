import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useUser } from '@/auth/AuthContext';
import { request } from '@/api/client';
import { useSyncExternalStore } from 'react';

import { parseOverview, type Meter } from './contract';
export { utilities, type Home, type Meter, type Overview, type Utility } from './contract';

export const meterPath = (m: Meter) => '/properties/' + m.propertyId + '/' + m.utility + '/' + m.id;
export function useOverview(propertyId?: string, includeActivity = false) {
  const user = useUser();
  return useQuery({
    queryKey: ['properties', 'overview', user.id, propertyId ?? 'all', includeActivity],
    queryFn: ({ signal }) =>
      request<unknown>(
        '/api/v1/dashboard/overview' + (propertyId ? '?propertyId=' + encodeURIComponent(propertyId) + (includeActivity ? '&includeActivity=true' : '') : ''),
        { signal },
      ).then(parseOverview),
    retry: false,
    staleTime: 15000,
    refetchOnWindowFocus: true,
  });
}
const changes = new EventTarget();
const listen = (fn: () => void) => {
  changes.addEventListener('change', fn);
  window.addEventListener('storage', fn);
  return () => {
    changes.removeEventListener('change', fn);
    window.removeEventListener('storage', fn);
  };
};
const fallback = new Map<string, string>();
function useLocal(key: string) {
  const id = 'estehlaky.dashboard.' + useUser().id + '.' + key;
  const value = useSyncExternalStore(listen, () => {
    if (fallback.has(id)) return fallback.get(id)!;
    try {
      return localStorage.getItem(id) ?? '';
    } catch {
      return '';
    }
  });
  return [
    value,
    (next: string) => {
      try {
        localStorage.setItem(id, next);
        fallback.delete(id);
      } catch {
        fallback.set(id, next);
      }
      changes.dispatchEvent(new Event('change'));
    },
  ] as const;
}
export function usePrivacy() {
  const [value, set] = useLocal('privacy');
  return [value === 'on', () => set(value === 'on' ? 'off' : 'on')] as const;
}
export function useFavorites() {
  const [value, set] = useLocal('favorites');
  const ids = new Set(value.split(',').filter(Boolean));
  return [
    ids,
    (id: string) => {
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      set([...ids].join(','));
    },
  ] as const;
}
export function useCopy() {
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith('ar');
  const tr = (a: string, e: string) => (ar ? a : e);
  const service = {
    electricity: tr('الكهرباء', 'Electricity'),
    water: tr('المياه', 'Water'),
    gas: tr('الغاز', 'Gas'),
  };
  const count = (n: number, type: 'houses' | 'meters' | 'members') => {
    const forms = {
      houses: ['عقار', 'عقارات', 'عقاران', 'property', 'properties'],
      meters: ['عداد', 'عدادات', 'عدادان', 'meter', 'meters'],
      members: ['عضو', 'أعضاء', 'عضوان', 'member', 'members'],
    }[type];
    return ar && n === 2 ? forms[2] : n + ' ' + forms[ar ? (n >= 3 && n <= 10 ? 1 : 0) : n === 1 ? 3 : 4];
  };
  const date = (
    s: string,
    opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
  ) => new Date(s).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', opts);
  return { ar, tr, service, count, date };
}
