import { request } from './client';
import { num, paged, queryString } from './shared';
import type { AdminUserDto, AuditFilter, AuditLogDto, PagedResult, RoleDto, RoleMemberDto } from './types';

const base = '/api/v1/admin';

const role = (r: RoleDto): RoleDto => ({ ...r, memberCount: num(r.memberCount) });

/** Administrators only: the API answers 403 to everyone else, whatever the app shows. */
export const adminApi = {
  roles: async () => (await request<RoleDto[]>(`${base}/roles`)).map(role),
  createRole: async (name: string) => role(await request<RoleDto>(`${base}/roles`, { method: 'POST', body: { name } })),
  /** Deletes the role together with every membership of it. Built-in roles cannot be deleted. */
  deleteRole: (roleId: string) => request<void>(`${base}/roles/${roleId}`, { method: 'DELETE' }),

  members: async (roleId: string, page: number, pageSize: number) =>
    paged(
      await request<PagedResult<RoleMemberDto>>(`${base}/roles/${roleId}/members${queryString({ page, pageSize })}`),
      (m) => m,
    ),
  addMember: (roleId: string, userId: string) =>
    request<RoleMemberDto>(`${base}/roles/${roleId}/members`, { method: 'POST', body: { userId } }),
  removeMember: (roleId: string, userId: string) =>
    request<void>(`${base}/roles/${roleId}/members/${userId}`, { method: 'DELETE' }),

  /** Every word typed must appear in the name or the email; best matches first. Empty = everyone. */
  users: async (search: string, page: number, pageSize: number, signal?: AbortSignal) =>
    paged(
      await request<PagedResult<AdminUserDto>>(`${base}/users${queryString({ search, page, pageSize })}`, { signal }),
      (u): AdminUserDto => ({ ...u, roles: u.roles ?? [] }),
    ),

  auditLogs: async (filter: AuditFilter, page: number, pageSize: number) =>
    paged(
      await request<PagedResult<AuditLogDto>>(
        `${base}/audit-logs${queryString({
          userId: filter.userId,
          eventType: filter.eventType,
          from: filter.from,
          to: filter.to,
          suspiciousOnly: filter.suspiciousOnly ? 'true' : undefined,
          page,
          pageSize,
        })}`,
      ),
      (l) => l,
    ),
  auditEventTypes: () => request<string[]>(`${base}/audit-logs/event-types`),
};
