import { ApiError } from './errors';
import { PropertyRole } from './types';
import type { InvitationCreatedDto, InvitationDto, MemberDto, PropertyDto } from './types';

/** The API documents roles as integers but also accepts names; be liberal in what we read. */
export function toRole(value: unknown): PropertyRole {
  if (typeof value === 'string') {
    const asNumber = Number(value);
    if (Number.isInteger(asNumber)) return toRole(asNumber);
    const key = Object.keys(PropertyRole).find((k) => k.toLowerCase() === value.toLowerCase());
    if (key) return PropertyRole[key as keyof typeof PropertyRole];
  }
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
  return PropertyRole.Viewer; // least privilege when unknown
}

export function normalizeProperty(p: PropertyDto): PropertyDto {
  // Shared sidebar data is rendered on every signed-in screen.
  if (!p || typeof p.id !== 'string' || !p.id || typeof p.name !== 'string')
    throw new ApiError(0, { failure: 'response' });
  return { ...p, myRole: toRole(p.myRole), memberCount: Number(p.memberCount) };
}
export const normalizeMember = (m: MemberDto): MemberDto => ({ ...m, role: toRole(m.role) });
export const normalizeInvitation = (i: InvitationDto): InvitationDto => ({ ...i, role: toRole(i.role) });
export const normalizeInvitationCreated = (i: InvitationCreatedDto): InvitationCreatedDto => ({
  ...i,
  role: toRole(i.role),
});
