import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { electricityApi } from '@/api/electricity';
import type { ApplianceInput, CreateMeterInput, PageParams, ReadingInput, RechargeInput } from '@/api/types';

export const elKeys = {
  root: ['electricity'] as const,
  meters: (propertyId: string) => ['electricity', 'property', propertyId, 'meters'] as const,
  meter: (id: string) => ['electricity', 'meter', id] as const,
  appliances: (id: string) => ['electricity', 'meter', id, 'appliances'] as const,
  readings: (id: string, p: PageParams) => ['electricity', 'meter', id, 'readings', p] as const,
  recent: (id: string) => ['electricity', 'meter', id, 'readings', 'recent'] as const,
  recharges: (id: string, p: PageParams) => ['electricity', 'meter', id, 'recharges', p] as const,
  month: (id: string, from: string) => ['electricity', 'meter', id, 'recharges', 'month', from] as const,
};

export const useMeters = (propertyId: string) =>
  useQuery({ queryKey: elKeys.meters(propertyId), queryFn: () => electricityApi.meters(propertyId) });

export const useMeter = (id: string) =>
  useQuery({ queryKey: elKeys.meter(id), queryFn: () => electricityApi.meter(id), retry: false });

export const useAppliances = (id: string) =>
  useQuery({ queryKey: elKeys.appliances(id), queryFn: () => electricityApi.appliances(id) });

export const useReadings = (id: string, params: PageParams, enabled = true) =>
  useQuery({
    queryKey: elKeys.readings(id, params),
    queryFn: () => electricityApi.readings(id, params),
    enabled,
    placeholderData: (previous) => previous,
  });

/** The latest 30 readings feed both the summary cards and the chart. */
export const useRecentReadings = (id: string) =>
  useQuery({ queryKey: elKeys.recent(id), queryFn: () => electricityApi.readings(id, { page: 1, pageSize: 30 }) });

export const useRecharges = (id: string, params: PageParams, enabled = true) =>
  useQuery({
    queryKey: elKeys.recharges(id, params),
    queryFn: () => electricityApi.recharges(id, params),
    enabled,
    placeholderData: (previous) => previous,
  });

export const useMonthRecharges = (id: string, from: string, enabled: boolean) =>
  useQuery({
    queryKey: elKeys.month(id, from),
    queryFn: () => electricityApi.recharges(id, { from, page: 1, pageSize: 100 }),
    enabled,
  });

/** Meter-level changes refresh everything electricity; entry-level changes refresh just that meter. */
function useRefresh(meterId?: string) {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: meterId ? elKeys.meter(meterId) : elKeys.root });
}

export function useCreateMeter(propertyId: string) {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (input: CreateMeterInput) => electricityApi.createMeter(propertyId, input), onSuccess: refresh });
}

export function useUpdateMeter(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { label: string; version: string; tierResetDay?: number }) => electricityApi.updateMeter(id, v),
    onSuccess: () => client.invalidateQueries({ queryKey: elKeys.root }),
    onError: () => client.invalidateQueries({ queryKey: elKeys.meter(id) }), // a stale version is the likely failure
  });
}

export function useDeleteMeter(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => electricityApi.removeMeter(id),
    onSuccess: () => {
      client.removeQueries({ queryKey: elKeys.meter(id) });
      return client.invalidateQueries({ queryKey: elKeys.root });
    },
  });
}

export function useCreateAppliance(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({ mutationFn: (input: ApplianceInput) => electricityApi.createAppliance(meterId, input), onSuccess: refresh });
}
export function useUpdateAppliance(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({
    mutationFn: (v: { id: string; input: ApplianceInput; version: string }) => electricityApi.updateAppliance(v.id, v.input, v.version),
    onSuccess: refresh,
    onError: refresh,
  });
}
export function useDeleteAppliance(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({ mutationFn: (id: string) => electricityApi.removeAppliance(id), onSuccess: refresh });
}

export function useCreateReading(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({
    mutationFn: (v: { input: ReadingInput; key: string }) => electricityApi.createReading(meterId, v.input, v.key),
    onSuccess: refresh,
  });
}
export function useUpdateReading(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({
    mutationFn: (v: { id: string; input: ReadingInput; version: string }) => electricityApi.updateReading(v.id, v.input, v.version),
    onSuccess: refresh,
    onError: refresh,
  });
}
export function useDeleteReading(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({ mutationFn: (id: string) => electricityApi.removeReading(id), onSuccess: refresh });
}

export function useCreateRecharge(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({
    mutationFn: (v: { input: RechargeInput; key: string }) => electricityApi.createRecharge(meterId, v.input, v.key),
    onSuccess: refresh,
  });
}
export function useUpdateRecharge(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({
    mutationFn: (v: { id: string; input: RechargeInput; version: string }) => electricityApi.updateRecharge(v.id, v.input, v.version),
    onSuccess: refresh,
    onError: refresh,
  });
}
export function useDeleteRecharge(meterId: string) {
  const refresh = useRefresh(meterId);
  return useMutation({ mutationFn: (id: string) => electricityApi.removeRecharge(id), onSuccess: refresh });
}
