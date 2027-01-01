/** The same rules the API applies to a role name, so mistakes show before the request is sent. */
export const ROLE_NAME_MIN = 2;
export const ROLE_NAME_MAX = 50;

/** Built-in role names and property role names: a new role may not take them. */
const RESERVED = ['admin', 'systemadministrator', 'user', 'notificationsender', 'owner', 'manager', 'tenant', 'viewer'];

export type RoleNameProblem = 'length' | 'characters' | 'reserved';

export function roleNameProblem(raw: string): RoleNameProblem | null {
  const name = raw.trim();
  if (name.length < ROLE_NAME_MIN || name.length > ROLE_NAME_MAX) return 'length';
  if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(name)) return 'characters';
  if (RESERVED.includes(name.toLowerCase())) return 'reserved';
  return null;
}
