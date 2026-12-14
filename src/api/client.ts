import { env } from '@/config/env';
import { ApiError, parseProblem } from './errors';
import { getDeviceId, tokens } from './tokens';
import type { AuthResponseDto } from './types';

/** Empty means same origin: the Vite dev proxy locally, or a reverse proxy in front of the app. */
const BASE = env.apiBaseUrl;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Set false for endpoints that must not carry (or retry with) a token. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Set false to handle a 401 yourself instead of refreshing and retrying. */
  refreshOn401?: boolean;
  /** Send a fresh Idempotency-Key so a retried create never duplicates (the API expects it on create actions). */
  idempotent?: boolean;
  idempotencyKey?: string;
}

/**
 * The API keeps the refresh token in an HttpOnly cookie (Path=/api/v1/auth) that it sets, rotates and clears itself.
 * A browser only stores, sends or deletes that cookie on a cross-origin call when the request opts in with
 * `credentials: 'include'`. So the opt-in applies to exactly the calls that touch the cookie, and to nothing else:
 *   - sign-in endpoints set it (login, login/2fa, register, external),
 *   - refresh reads and rotates it, logout reads and clears it,
 *   - logout-all, change-password and reset-password end every session and clear it,
 *   - deleting the account and confirming an email change do the same from under /me.
 */
const COOKIE_PATHS_OUTSIDE_AUTH = new Set(['/api/v1/me/delete', '/api/v1/me/email/confirm']);
export const usesRefreshCookie = (path: string): boolean => path.startsWith('/api/v1/auth/') || COOKIE_PATHS_OUTSIDE_AUTH.has(path);

const sessionEndedListeners = new Set<() => void>();

/** Called when the refresh token is rejected, so the UI can return to sign-in. */
export function onSessionEnded(listener: () => void): () => void {
  sessionEndedListeners.add(listener);
  return () => {
    sessionEndedListeners.delete(listener);
  };
}

/** Responses are wrapped as { data, success, statusCode, message }; unwrap when present. */
function unwrap<T>(json: unknown): T {
  if (json && typeof json === 'object' && 'success' in json && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

async function send<T>(path: string, opts: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': document.documentElement.lang || 'ar',
  };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  // CSRF guard: the API requires this header when the refresh cookie is what authorises the call (refresh and logout).
  const cookie = usesRefreshCookie(path);
  if (cookie) headers['X-Requested-With'] = 'XMLHttpRequest';
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  if (opts.auth !== false && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      credentials: cookie ? 'include' : 'same-origin', // other calls authenticate with the bearer token alone
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0);
  }

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) throw parseProblem(res.status, json);
  return unwrap<T>(json);
}

/**
 * Refresh tokens are single-use and the API wants one refresh at a time, so every
 * caller shares the in-flight promise (this also covers React StrictMode's double effects).
 */
let refreshing: Promise<AuthResponseDto | null> | null = null;

export function refreshSession(): Promise<AuthResponseDto | null> {
  refreshing ??= performRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function performRefresh(): Promise<AuthResponseDto | null> {
  if (!tokens.canRefresh) return null;
  try {
    const auth = await send<AuthResponseDto>('/api/v1/auth/refresh', {
      method: 'POST',
      auth: false,
      body: { deviceId: getDeviceId() }, // no token in the body: the API reads the HttpOnly cookie
    });
    tokens.set(auth);
    return auth;
  } catch (err) {
    // A rejected token ends the session. A network blip, a timeout or rate limiting (the API allows 10
    // auth calls a minute per IP, refresh included) must not sign anyone out.
    const rejected = err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
    if (rejected) tokens.clear();
    else throw err;
    return null;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  // One key per user action, reused if the request is retried after a token refresh.
  const opts = options.idempotent && !options.idempotencyKey ? { ...options, idempotencyKey: crypto.randomUUID() } : options;
  try {
    return await send<T>(path, opts);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && err.code !== 'Auth.LockedOut' &&
        opts.auth !== false && opts.refreshOn401 !== false) {
      const renewed = await refreshSession();
      if (renewed) return send<T>(path, opts);
      sessionEndedListeners.forEach((fn) => fn());
    }
    throw err;
  }
}
