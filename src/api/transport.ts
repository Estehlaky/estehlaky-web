import { validation } from './validators.ts';
import { offline, setUnavailable, trackSlowRequest } from './connection.ts';
import { ApiError, isTransient, parseProblem } from './errors.ts';

export type Delivery = 'read' | 'keyed' | 'write' | 'auth' | 'pulse';
interface Options {
  delivery: Delivery;
  download?: boolean;
  signal?: AbortSignal;
  session?: AbortSignal;
  timeoutMs?: number;
}

function retryAfter(value: string | null) {
  if (!value) return undefined;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

// No replay of ordinary writes, token rotation or short-lived typing events.
export function retryDelay(delivery: Delivery, status: number, previous: number, after: string | null) {
  if (status === 499 && delivery !== 'read') return null;
  const limit = delivery === 'read' ? 2 : delivery === 'keyed' ? 1 : 0;
  if (previous >= limit || ![0, 408, 429, 499, 500, 502, 503, 504].includes(status)) return null;
  const wait = retryAfter(after);
  if ((status === 429 && wait === undefined) || (wait !== undefined && wait > 5000)) return null;
  return Math.max(wait ?? 0, 500 * 2 ** previous + Math.random() * 350);
}

const cancelled = () => new DOMException('Request cancelled', 'AbortError');

function pause(delay: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(cancelled());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, delay);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
}

async function readResponse(response: Response, download: boolean, validated?: (text: string) => void) {
  if (response.ok && download) {
    if (response.headers.get('content-type')?.includes('text/html')) throw new ApiError(0, { failure: 'response' });
    const file = await response.blob();
    if (!file.size) throw new ApiError(0, { failure: 'response' });
    return file;
  }
  const text = await response.text();
  if (!text && response.ok && response.status !== 204 && response.status !== 205)
    throw new ApiError(0, { failure: 'response' });
  let value: unknown = null;
  if (text) {
    try {
      value = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError(0, { failure: 'response' });
    }
  }
  if (!response.ok) throw parseProblem(response.status, value);
  // A proxy can return an API failure envelope with HTTP 200. Never treat it as saved.
  if (value && typeof value === 'object' && 'success' in value && value.success === false &&
      ('statusCode' in value || 'data' in value)) throw new ApiError(0, { failure: 'response' });
  if (response.status === 200) validated?.(text);
  return value;
}

// Cover the response body as well as headers. A network failure can occur after fetch resolves.
export async function transport(url: string, init: RequestInit, options: Options): Promise<unknown> {
  const { delivery, signal, session, download = false } = options;
  const transfer = download || init.body instanceof FormData;
  const validator = delivery === 'read' && !transfer ? validation(url, init, session) : undefined;
  const pulse = delivery === 'pulse';
  const budget = options.timeoutMs ?? (transfer ? 360000 : pulse ? 3000 : delivery === 'read' ? 45000 : 60000);
  const started = performance.now();
  const lifetime = new AbortController();
  const stop = () => lifetime.abort();
  const wasCancelled = () => signal?.aborted || session?.aborted;
  if (wasCancelled()) throw cancelled();
  if (offline()) throw new ApiError(0, { failure: 'offline' });
  signal?.addEventListener('abort', stop);
  session?.addEventListener('abort', stop);
  globalThis.addEventListener?.('offline', stop);
  const finish = pulse ? undefined : trackSlowRequest();
  let sent = false;
  const uncertain = () => sent && (delivery === 'write' || delivery === 'keyed');
  try {
    for (let attempt = 0; ; attempt++) {
      const remaining = budget - (performance.now() - started);
      if (wasCancelled()) throw cancelled();
      if (offline() || lifetime.signal.aborted) throw new ApiError(0, { failure: 'offline', uncertain: uncertain() });
      if (remaining <= 0) throw new ApiError(0, { failure: 'timeout', uncertain: uncertain() });
      const controller = new AbortController();
      const abort = () => controller.abort();
      lifetime.signal.addEventListener('abort', abort);
      const limit = delivery === 'read' && !transfer ? Math.min(25000, remaining) : remaining;
      const timer = setTimeout(abort, limit);
      let response: Response | undefined;
      let error: ApiError;
      try {
        sent = true;
        response = validator ? await validator.fetch(controller.signal) : await fetch(url, { ...init, signal: controller.signal });
        if ([401, 403, 404, 410].includes(response.status)) validator?.forget();
        let raw: string | undefined;
        const result = await readResponse(response, download, validator ? text => { raw = text; } : undefined);
        if (wasCancelled()) throw cancelled();
        // A response body may finish resolving after the offline event or deadline.
        if (controller.signal.aborted) throw cancelled();
        if (raw !== undefined) validator?.save(raw, response.headers.get('ETag'));
        if (!pulse) setUnavailable(false);
        return result;
      } catch (cause) {
        if (wasCancelled()) throw cancelled();
        if (lifetime.signal.aborted || offline()) throw new ApiError(0, { failure: 'offline', uncertain: uncertain() });
        if (cause instanceof ApiError && cause.status !== 0) error = cause;
        else if (response && !response.ok) error = parseProblem(response.status, null);
        else error = new ApiError(0, {
          failure: controller.signal.aborted ? 'timeout' : cause instanceof ApiError ? cause.failure : 'network',
          uncertain: uncertain(),
        });
      } finally {
        clearTimeout(timer);
        lifetime.signal.removeEventListener('abort', abort);
      }
      const delay = transfer ? null : retryDelay(delivery, error.status, attempt, response?.headers.get('Retry-After') ?? null);
      if (delay === null || performance.now() - started + delay >= budget) {
        if (!pulse && [0, 502, 503, 504].includes(error.status)) setUnavailable(true);
        if (!pulse && !isTransient(error)) setUnavailable(false);
        if (uncertain() && (error.status >= 500 || error.status === 408 || error.status === 499))
          throw new ApiError(error.status, { uncertain: true });
        throw error;
      }
      await pause(delay, lifetime.signal).catch(() => {
        if (wasCancelled()) throw cancelled();
        throw new ApiError(0, { failure: 'offline', uncertain: uncertain() });
      });
    }
  } finally {
    finish?.();
    signal?.removeEventListener('abort', stop);
    session?.removeEventListener('abort', stop);
    globalThis.removeEventListener?.('offline', stop);
  }
}
