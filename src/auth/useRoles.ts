import { tokens } from '@/api/tokens';
import { useAuth } from './AuthContext';

/** Role names the API knows today. A role added later needs no change here: call `useHasRole('NewRole')`. */
export const AppRole = { Admin: 'Admin', SystemAdministrator: 'SystemAdministrator', User: 'User' } as const;

/**
 * The signed-in person's roles, as written in the access token. For DISPLAY ONLY: hiding a button is a courtesy, and the
 * API still refuses (403) anything the person's roles in its database do not allow.
 */
export function useRoles(): string[] {
  const { status } = useAuth();
  return status === 'authenticated' ? tokens.roles : [];
}

export function useHasRole(role: string): boolean {
  const target = role.toLowerCase();
  return useRoles().some((r) => r.toLowerCase() === target);
}
