import { invalidatePlanning } from '@/api/derivedCache';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/api/properties';
import type { PropertyRole } from '@/api/types';

export const propertyKeys = {
  all: ['properties'] as const,
  detail: (id: string) => ['properties', id] as const,
  members: (id: string) => ['properties', id, 'members'] as const,
  invitations: (id: string) => ['properties', id, 'invitations'] as const,
};

export const useProperties = (page = 1) => useQuery({
  queryKey: [...propertyKeys.all, 'page', page],
  queryFn: () => propertiesApi.list(page),
});

export const useMemberPage = (id: string, page: number) => useQuery({
  queryKey: [...propertyKeys.members(id), 'page', page],
  queryFn: () => propertiesApi.memberPage(id, page),
});

export const useProperty = (id: string) =>
  useQuery({ queryKey: propertyKeys.detail(id), queryFn: () => propertiesApi.get(id), retry: false });

export const useMembers = (id: string) =>
  useQuery({ queryKey: propertyKeys.members(id), queryFn: () => propertiesApi.members(id) });

export const useInvitations = (id: string, enabled: boolean) =>
  useQuery({ queryKey: propertyKeys.invitations(id), queryFn: () => propertiesApi.invitations(id), enabled });

/** Anything that changes a property, its members or its invitations refreshes everything under ['properties']. */
function useInvalidate() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: propertyKeys.all }),
    invalidatePlanning(client, undefined, true),
  ]);
}

export function useCreateProperty() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (name: string) => propertiesApi.create(name), onSuccess: invalidate });
}

export function useAcceptInvitation() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (code: string) => propertiesApi.acceptInvitation(code), onSuccess: invalidate });
}

export function useRenameProperty(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { name: string; version: string }) => propertiesApi.rename(id, v.name, v.version),
    onSuccess: invalidate,
    onError: invalidate, // a stale version is the likely failure: pull the latest
  });
}

export function useDeleteProperty(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => propertiesApi.remove(id),
    onSuccess: () => {
      client.removeQueries({ queryKey: propertyKeys.detail(id) });
      void invalidatePlanning(client, undefined, true);
      return client.invalidateQueries({ queryKey: propertyKeys.all });
    },
  });
}

export function useLeaveProperty(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => propertiesApi.leave(id),
    onSuccess: () => {
      client.removeQueries({ queryKey: propertyKeys.detail(id) });
      void invalidatePlanning(client, undefined, true);
      return client.invalidateQueries({ queryKey: propertyKeys.all });
    },
  });
}

export function useChangeRole(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { userId: string; role: PropertyRole }) => propertiesApi.changeRole(id, v.userId, v.role),
    onSuccess: invalidate,
  });
}

export function useRemoveMember(id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (userId: string) => propertiesApi.removeMember(id, userId), onSuccess: invalidate });
}

export function useTransferOwnership(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (userId: string) => propertiesApi.transferOwnership(id, userId),
    onSuccess: invalidate,
  });
}

export function useCreateInvitation(id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({role, recipientId}: {role: PropertyRole; recipientId?: string}) => propertiesApi.createInvitation(id, role, recipientId), onSuccess: invalidate });
}

export function useCancelInvitation(id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (invitationId: string) => propertiesApi.cancelInvitation(id, invitationId), onSuccess: invalidate });
}
