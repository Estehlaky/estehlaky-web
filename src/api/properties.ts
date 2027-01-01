import { getPage } from './listPage';
import { request } from './client';
import {
  normalizeInvitation,
  normalizeInvitationCreated,
  normalizeMember,
  normalizeProperty,
} from './normalize';
import type { InvitationCreatedDto, InvitationDto, MemberDto, PropertyDto, PropertyRole } from './types';

const base = '/api/v1/properties';

export const propertiesApi = {
  list: (page: number) => getPage(base, page, normalizeProperty),
  get: async (id: string) => normalizeProperty(await request<PropertyDto>(`${base}/${id}`)),
  create: async (name: string) =>
    normalizeProperty(await request<PropertyDto>(base, { method: 'POST', body: { name } })),
  rename: async (id: string, name: string, version: string) =>
    normalizeProperty(await request<PropertyDto>(`${base}/${id}`, { method: 'PUT', body: { name, version } })),
  remove: (id: string) => request<void>(`${base}/${id}`, { method: 'DELETE' }),

  memberPage: (id: string, page: number) => getPage(base + '/' + id + '/members', page, normalizeMember),
  members: async (id: string) => (await request<MemberDto[]>(`${base}/${id}/members`)).map(normalizeMember),
  changeRole: (id: string, userId: string, role: PropertyRole) =>
    request<void>(`${base}/${id}/members/${userId}/role`, { method: 'PUT', body: { role } }),
  removeMember: (id: string, userId: string) =>
    request<void>(`${base}/${id}/members/${userId}`, { method: 'DELETE' }),
  leave: (id: string) => request<void>(`${base}/${id}/leave`, { method: 'POST' }),
  transferOwnership: (id: string, newOwnerUserId: string) =>
    request<void>(`${base}/${id}/transfer-ownership`, { method: 'POST', body: { newOwnerUserId } }),

  invitations: async (id: string) =>
    (await request<InvitationDto[]>(`${base}/${id}/invitations`)).map(normalizeInvitation),
  createInvitation: async (id: string, role: PropertyRole, recipientId?: string) =>
    normalizeInvitationCreated(
      await request<InvitationCreatedDto>(`${base}/${id}/invitations`, { method: 'POST', body: { role, recipientId } }),
    ),
  cancelInvitation: (id: string, invitationId: string) =>
    request<void>(`${base}/${id}/invitations/${invitationId}`, { method: 'DELETE' }),

  acceptInvitation: async (code: string) =>
    normalizeProperty(await request<PropertyDto>('/api/v1/invitations/accept', { method: 'POST', body: { code } })),
};
