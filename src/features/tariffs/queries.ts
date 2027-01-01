import { useTranslation } from 'react-i18next';
import { useUser } from '@/auth/AuthContext';
import { tokens } from '@/api/tokens';
import { isTransient } from '@/api/errors';
import { env } from '@/config/env';
import { recallRates, rememberRates } from './snapshot';
import { catalogPolicy } from '@/api/readPolicy';
import { invalidatePlanning } from '@/api/derivedCache';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/errors';
import { pricingApi } from '@/api/pricing';
import type { BillingMode, CreateTariffInput, MeterCategory, SetTariffVerificationInput, TariffFilter } from '@/api/types';
import { volumeApi, type VolumeUtility } from '@/api/volume';
import { elKeys } from '@/features/electricity/queries';
import { volumeKeys } from '@/features/volume/volumeKeys';

export const tariffKeys = {
  root: ['tariffs'] as const,
  list: (f: TariffFilter, utility?: VolumeUtility) => ['tariffs', 'list', utility ?? 'electricity', f.category ?? '', f.billingMode ?? ''] as const,
  inForce: (category: MeterCategory, billingMode: BillingMode, utility?: VolumeUtility) => ['tariffs', 'in-force', utility ?? 'electricity', category, billingMode] as const,
};

export function useTariffs(filter: TariffFilter, utility?: VolumeUtility) {
  const { i18n } = useTranslation();
  const user = useUser();
  const key = [...tariffKeys.list(filter, utility), user.id, i18n.language];
  const scope = JSON.stringify([env.apiBaseUrl, ...key]);
  const client = useQueryClient();
  const snapshot = useQuery({
    queryKey: ['saved-rates', ...key], queryFn: () => recallRates(scope),
    enabled: !client.getQueryData(key), gcTime: 0, networkMode: 'always', retry: false,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  const list = useQuery({
    ...catalogPolicy,
    queryKey: key,
    queryFn: async ({ signal }) => {
      const session = tokens.signal;
      const rows = await (utility ? volumeApi.tariffs(utility, filter, signal) : pricingApi.tariffs(filter, signal));
      if (!signal.aborted && !session.aborted) void rememberRates(scope, rows, session);
      return rows;
    },
  });
  const preview = !list.data && (!list.error || isTransient(list.error)) ? snapshot.data : null;
  return { ...list, data: list.data ?? preview?.rows, savedAt: preview?.checked, isPending: list.isPending && !preview };
}

/** A 404 just means no tariff has been entered yet, so it is not retried. */
export const useInForceTariff = (category: MeterCategory | undefined, billingMode: BillingMode | undefined, utility?: VolumeUtility) =>
  useQuery({
    queryKey: tariffKeys.inForce(category ?? 'Household', billingMode ?? 'Prepaid', utility),
    queryFn: async () => utility ? volumeApi.tariffInForce(utility, { category, billingMode }) : pricingApi.tariffInForce({ category, billingMode }),
    enabled: category !== undefined && billingMode !== undefined,
    retry: false,
  });

export function useCreateTariff(utility?: VolumeUtility) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { input: CreateTariffInput; key: string; name: string }) => utility
      ? volumeApi.createTariff(utility, v.name, v.input, v.key) : pricingApi.createTariff(v.input, v.key),
    onSuccess: () => Promise.all([
      invalidatePlanning(client),
      client.invalidateQueries({ queryKey: tariffKeys.root }),
      client.invalidateQueries({ queryKey: utility ? volumeKeys.analyticsRoot(utility) : elKeys.root }),
      client.invalidateQueries({ queryKey: ['admin', 'audit'] }),
    ]),
  });
}

export function useSetTariffVerification(utility?: VolumeUtility) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { tariffId: string; input: SetTariffVerificationInput }) => utility
      ? volumeApi.setTariffVerification(utility, v.tariffId, v.input) : pricingApi.setTariffVerification(v.tariffId, v.input),
    onSettled: (_, error) => {
      if (!error || (error instanceof ApiError && error.status === 409)) {
        return Promise.all([
          invalidatePlanning(client),
          client.invalidateQueries({ queryKey: tariffKeys.root }),
          client.invalidateQueries({ queryKey: utility ? volumeKeys.analyticsRoot(utility) : elKeys.root }),
          client.invalidateQueries({ queryKey: ['admin', 'audit'] }),
        ]);
      }
    },
  });
}
