import { PropertyRole } from '@/api/types';

export const isOwner = (role: PropertyRole): boolean => role === PropertyRole.Owner;

/** Owners and managers can rename the property and manage invitations. */
export const canManage = (role: PropertyRole): boolean =>
  role === PropertyRole.Owner || role === PropertyRole.Manager;

/** The owner can remove anyone else; a manager can remove tenants and viewers. */
export function canRemoveMember(actor: PropertyRole, target: PropertyRole): boolean {
  if (actor === PropertyRole.Owner) return target !== PropertyRole.Owner;
  if (actor === PropertyRole.Manager) return target === PropertyRole.Tenant || target === PropertyRole.Viewer;
  return false;
}

/** Roles that can be handed out (Owner is only ever transferred). */
export const ASSIGNABLE_ROLES: PropertyRole[] = [PropertyRole.Manager, PropertyRole.Tenant, PropertyRole.Viewer];

/** Owners, managers and tenants record readings and recharges; viewers only look. */
export const canRecord = (role: PropertyRole): boolean => role !== PropertyRole.Viewer;

/** Owners and managers can edit or delete any entry; a tenant only the ones they recorded. */
export function canEditEntry(role: PropertyRole, recordedByUserId: string | null, userId: string): boolean {
  if (canManage(role)) return true;
  return role === PropertyRole.Tenant && recordedByUserId === userId;
}

/** Owners invite any role but owner; managers invite tenants and viewers. */
export function invitableRoles(actor: PropertyRole): PropertyRole[] {
  if (actor === PropertyRole.Owner) return ASSIGNABLE_ROLES;
  if (actor === PropertyRole.Manager) return [PropertyRole.Tenant, PropertyRole.Viewer];
  return [];
}
