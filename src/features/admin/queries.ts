import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import type { AuditFilter } from '@/api/types';

export const adminKeys = {
  root: ['admin'] as const,
  roles: ['admin', 'roles'] as const,
  members: (roleId: string, page: number) => ['admin', 'roles', roleId, 'members', page] as const,
  users: (search: string, page: number, pageSize: number) => ['admin', 'users', search, page, pageSize] as const,
  audit: (filter: AuditFilter, page: number, pageSize: number) => ['admin', 'audit', filter, page, pageSize] as const,
  eventTypes: ['admin', 'audit', 'event-types'] as const,
};

export const useRoles = () => useQuery({ queryKey: adminKeys.roles, queryFn: adminApi.roles });

export const useRoleMembers = (roleId: string, page: number, pageSize = 20) =>
  useQuery({
    queryKey: adminKeys.members(roleId, page),
    queryFn: () => adminApi.members(roleId, page, pageSize),
    placeholderData: keepPreviousData,
  });

export const useUserSearch = (search: string, page: number, pageSize: number, enabled = true) =>
  useQuery({
    queryKey: adminKeys.users(search, page, pageSize),
    queryFn: ({ signal }) => adminApi.users(search, page, pageSize, signal),
    enabled,
    // A previous search must never expose a selectable stale user.
    gcTime: 0,
  });

export const useAuditLogs = (filter: AuditFilter, page: number, pageSize = 25) =>
  useQuery({
    queryKey: adminKeys.audit(filter, page, pageSize),
    queryFn: () => adminApi.auditLogs(filter, page, pageSize),
    placeholderData: keepPreviousData,
  });

export const useAuditEventTypes = () =>
  useQuery({ queryKey: adminKeys.eventTypes, queryFn: adminApi.auditEventTypes, staleTime: 60_000 });

/** A role change moves member counts, member lists, each person's roles and the audit log: refresh all of them. */
function useRefreshAdmin() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: adminKeys.root });
}

export function useCreateRole() {
  const refresh = useRefreshAdmin();
  return useMutation({ mutationFn: (name: string) => adminApi.createRole(name), onSuccess: refresh });
}

export function useDeleteRole() {
  const refresh = useRefreshAdmin();
  return useMutation({ mutationFn: (roleId: string) => adminApi.deleteRole(roleId), onSuccess: refresh });
}

export function useAddRoleMember() {
  const refresh = useRefreshAdmin();
  return useMutation({
    mutationFn: (v: { roleId: string; userId: string }) => adminApi.addMember(v.roleId, v.userId),
    onSuccess: refresh,
  });
}

export function useRemoveRoleMember() {
  const refresh = useRefreshAdmin();
  return useMutation({
    mutationFn: (v: { roleId: string; userId: string }) => adminApi.removeMember(v.roleId, v.userId),
    onSuccess: refresh,
  });
}
