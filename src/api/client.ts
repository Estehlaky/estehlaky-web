import { newId } from '@/lib/newId';
import { env } from '@/config/env';
import { ApiError } from './errors';
import { transport, type Delivery } from './transport';
import { getDeviceId, tokens } from './tokens';
import type { AuthResponseDto } from './types';

/** Empty means same origin: the Vite dev proxy locally, or a reverse proxy in front of the app. */
const BASE = env.apiBaseUrl;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  download?: boolean;
  /** Set false for endpoints that must not carry (or retry with) a token. */
  auth?: boolean;
  signal?: AbortSignal;
  /** The chat API deduplicates text posts by room, sender and clientId. */
  chatMessage?: boolean;
  pulse?: boolean;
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
  if (opts.body !== undefined && !(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  // CSRF guard: the API requires this header when the refresh cookie is what authorises the call (refresh and logout).
  const cookie = usesRefreshCookie(path);
  if (cookie) headers['X-Requested-With'] = 'XMLHttpRequest';
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  if (opts.auth !== false && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

  const method = opts.method ?? 'GET';
  const delivery: Delivery = opts.pulse ? 'pulse'
    : method === 'GET' || path === '/api/v1/chat/search' || (method === 'POST' && path === '/api/v1/notifications/scopes') ? 'read'
    : path.startsWith('/api/v1/auth/') ? 'auth'
    : method === 'POST' && (opts.idempotencyKey || opts.chatMessage) ? 'keyed' : 'write';
  const data = await transport(BASE + path, {
    method, headers,
    body: opts.body instanceof FormData ? opts.body : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: cookie ? 'include' : 'same-origin',
  }, {
    delivery, download: opts.download, signal: opts.signal,
    session: opts.auth === false ? undefined : tokens.signal,
  });
  return unwrap<T>(data);
}

/**
 * Refresh tokens are single-use and the API wants one refresh at a time, so every
 * caller shares the in-flight promise (this also covers React StrictMode's double effects).
 */
const refreshes = new WeakMap<AbortSignal, Promise<AuthResponseDto | null>>();

export function refreshSession(): Promise<AuthResponseDto | null> {
  const session = tokens.signal;
  const pending = refreshes.get(session);
  if (pending) return pending;
  const next = performRefresh(session).finally(() => refreshes.delete(session));
  refreshes.set(session, next);
  return next;
}

async function performRefresh(session: AbortSignal): Promise<AuthResponseDto | null> {
  if (!tokens.canRefresh) return null;
  try {
    const auth = await send<AuthResponseDto>('/api/v1/auth/refresh', {
      method: 'POST', auth: false, signal: session, body: { deviceId: getDeviceId() },
    });
    session.throwIfAborted();
    if (!auth?.user?.id || !auth.accessToken) throw new ApiError(0, { failure: 'response' });
    // A cookie can change in a different tab. Never replay a pending write as someone else.
    if (tokens.owner && tokens.owner !== auth.user.id) throw new ApiError(401);
    tokens.set(auth);
    return auth;
  } catch (err) {
    // Only a definitive rejection ends the session. Keep it across timeouts, 429 and proxy errors.
    if (!(err instanceof ApiError && err.status === 401) || session.aborted) throw err;
    const signedIn = !!tokens.owner;
    tokens.clear();
    if (signedIn) sessionEndedListeners.forEach((fn) => fn());
    return null;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const opts = options.idempotent && !options.idempotencyKey ? { ...options, idempotencyKey: newId() } : options;
  const access = tokens.access;
  const session = tokens.signal;
  try {
    return await send<T>(path, opts);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && err.code !== 'Auth.LockedOut' &&
        opts.auth !== false && opts.refreshOn401 !== false && !opts.pulse) {
      session.throwIfAborted();
      opts.signal?.throwIfAborted();
      // Another request may already have completed the single shared refresh.
      if (tokens.access && tokens.access !== access) return send<T>(path, opts);
      if (!tokens.canRefresh) {
        tokens.clear();
        sessionEndedListeners.forEach((fn) => fn());
      } else if (await refreshSession()) {
        session.throwIfAborted();
        opts.signal?.throwIfAborted();
        return send<T>(path, opts);
      }
    }
    throw err;
  }
}
