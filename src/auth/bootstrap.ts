import { ApiError } from '@/api/errors';
import type { AuthResponseDto, UserDto } from '@/api/types';

export type BootResult =
  | { kind: 'restored'; user: UserDto }
  | { kind: 'refreshed'; auth: AuthResponseDto }
  | { kind: 'anonymous' };

export interface BootDeps {
  /** Load this tab's still-valid access token into memory. */
  restore: () => boolean;
  dropAccess: () => void;
  canRefresh: () => boolean;
  getMe: () => Promise<UserDto>;
  refresh: () => Promise<AuthResponseDto | null>;
}

/**
 * What to do when the app starts (or reloads), cheapest first:
 *   1. A valid access token from this tab: just ask who the user is. No refresh, so the refresh cookie is not rotated.
 *   2. No usable token but a session exists: refresh once through the cookie.
 *   3. Otherwise: signed out.
 * A network failure is rethrown so the caller can show the signed-out screen without forgetting the session.
 */
export async function bootstrapSession(d: BootDeps): Promise<BootResult> {
  if (d.restore()) {
    try {
      return { kind: 'restored', user: await d.getMe() };
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) throw err;
      d.dropAccess(); // the API no longer accepts it (revoked or expired early): fall back to one refresh
    }
  }
  if (d.canRefresh()) {
    const auth = await d.refresh();
    if (auth) return { kind: 'refreshed', auth };
  }
  return { kind: 'anonymous' };
}
