/**
 * Reads the claims of an access or ID token for DISPLAY ONLY (showing or hiding a button, naming the account that signed in).
 * Anyone can read or edit this text, so it is never a permission or proof of identity: the API checks every token itself.
 */
export function claimsFromToken(token: string | null): Record<string, unknown> {
  if (!token) return {};
  try {
    const payload = token.split('.')[1];
    if (!payload) return {};
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === 'object' ? (claims as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * The roles written in an access token, for DISPLAY ONLY. The API writes one role as a string and several as an array.
 */
export function rolesFromToken(token: string | null): string[] {
  const role = claimsFromToken(token).role;
  const raw = Array.isArray(role) ? role : role === undefined ? [] : [role];
  return raw.filter((r): r is string => typeof r === 'string' && r !== '');
}

/** The email an ID token says it belongs to (empty when it has none). Used only to name the account in a two-factor step. */
export function emailFromToken(token: string | null): string {
  const claims = claimsFromToken(token);
  const email = typeof claims.email === 'string' ? claims.email : typeof claims.preferred_username === 'string' ? claims.preferred_username : '';
  return email.trim();
}
