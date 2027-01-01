import { newId } from '@/lib/newId';
import { rolesFromToken } from '@/lib/jwt';
import type { AuthResponseDto } from './types';

const HINT_KEY = 'estehlaky.session';
const ACCESS_KEY = 'estehlaky.access';
const DEVICE_KEY = 'estehlaky.device';
/** Earlier versions kept the refresh token here. It must not linger in the browser. */
const LEGACY_REFRESH_KEY = 'estehlaky.refresh';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode): the session just won't survive a reload */
  }
}

/** Per-tab storage: it survives a reload but not closing the tab, and other tabs never see it. */
function readTab(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeTab(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* ignore: the next reload will refresh instead */
  }
}

/** A stored access token is reused only if it has at least this long left, so it cannot die mid-request. */
const MIN_REMAINING_MS = 60_000;

write(LEGACY_REFRESH_KEY, null);

let warned = false;
/**
 * The API keeps the refresh token in an HttpOnly cookie and sends an empty one in the response body. A non-empty token means
 * the server has not been updated to do that: the app never stores it, so the session would end after 15 minutes. Say so loudly.
 */
function warnServerNotUsingCookie(): void {
  if (warned) return;
  warned = true;
  console.error(
    '[auth] The API returned the refresh token in the response body. This app expects the API to keep it in an HttpOnly cookie ' +
      '(see backend-refresh-cookie). Sessions will end after 15 minutes until the API is updated.',
  );
}

/**
 * The access token is short-lived (15 minutes). It is kept in memory and mirrored to this tab's sessionStorage, so a page reload
 * reuses it and the refresh cookie is not rotated on every reload. Refresh happens only once the token has expired (or the API
 * answers 401). The refresh token itself is an HttpOnly cookie that page scripts can never read; the browser stores only a
 * harmless "a session probably exists" flag.
 */
let accessToken: string | null = null;
let owner: string | null = null;
let session = new AbortController();

function endSession() {
  void import('../features/tariffs/snapshot').then(m => m.forgetRates()).catch(() => {});
  session.abort();
  session = new AbortController();
  owner = null;
}

export const tokens = {
  get signal() { return session.signal; },
  get owner() { return owner; },
  get access(): string | null {
    return accessToken;
  },
  /** The roles in the access token, to show or hide screens. Never a permission: the API checks them itself. */
  get roles(): string[] {
    return rolesFromToken(accessToken);
  },
  // A hint only. Authentication still requires the existing session verification.
  get hasSessionHint(): boolean {
    return !!accessToken || !!readTab(ACCESS_KEY) || read(HINT_KEY) === '1';
  },
  /** Whether a refresh attempt is worth making. */
  get canRefresh(): boolean {
    return read(HINT_KEY) === '1';
  },
  set(auth: AuthResponseDto): void {
    if (owner && owner !== auth.user.id) endSession();
    owner = auth.user.id;
    accessToken = auth.accessToken;
    if (auth.refreshToken) warnServerNotUsingCookie();
    write(HINT_KEY, '1');
    writeTab(ACCESS_KEY, JSON.stringify({ t: auth.accessToken, e: auth.accessTokenExpiresAt }));
  },
  /**
   * After a reload: load this tab's access token if it is still valid for a while. Returns false (and forgets it) when it is
   * missing, malformed or about to expire, in which case the caller refreshes once.
   */
  restore(): boolean {
    if (accessToken) return true;
    const raw = readTab(ACCESS_KEY);
    if (!raw) return false;
    try {
      const { t, e } = JSON.parse(raw) as { t?: unknown; e?: unknown };
      const remaining = typeof e === 'string' ? Date.parse(e) - Date.now() : Number.NaN;
      if (typeof t === 'string' && t !== '' && remaining > MIN_REMAINING_MS) {
        accessToken = t;
        return true;
      }
    } catch {
      /* malformed: fall through and drop it */
    }
    writeTab(ACCESS_KEY, null);
    return false;
  },
  identify(userId: string) {
    owner = userId;
  },
  /** Forget the access token only (the session may still be refreshable through the cookie). */
  dropAccess(): void {
    accessToken = null;
    writeTab(ACCESS_KEY, null);
  },
  clear(): void {
    endSession();
    accessToken = null;
    writeTab(ACCESS_KEY, null);
    write(HINT_KEY, null);
  },
};

/** A stable id for this browser, sent so the Devices list can recognise it. */
export function getDeviceId(): string {
  let id = read(DEVICE_KEY);
  if (!id) {
    id = newId();
    write(DEVICE_KEY, id);
  }
  return id;
}
