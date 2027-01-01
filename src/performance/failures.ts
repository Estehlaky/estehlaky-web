import { isModuleFetchFailure } from '@/api/pageLoad';
import { ApiError } from '@/api/errors';
import { env } from '@/config/env';
import { pageGroup } from './pageGroup';

type Kind = 'Route' | 'Render' | 'Script' | 'Promise' | 'Query' | 'Mutation' | 'Response';
const recent = new Map<string, number>();
// Separate from the API transport to avoid refresh, retry and reporting loops.
// Classify locally. Never forward exception messages, component stacks, URLs or query keys.
export function reportFailure(kind: Kind, error: unknown) {
  try {
    if (!navigator.onLine || navigator.doNotTrack === '1' ||
        (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (error instanceof ApiError) {
      if (error.failure !== 'response') return; // HTTP failures are recorded by the API.
      kind = 'Response';
    }
    const category = error instanceof ApiError ? 'InvalidResponse'
      : isModuleFetchFailure(error) ? 'ModuleLoad'
      : error instanceof TypeError ? 'TypeError' : error instanceof SyntaxError ? 'SyntaxError'
      : error instanceof RangeError ? 'RangeError' : error instanceof ReferenceError ? 'ReferenceError' : 'Other';
    const page = pageGroup(location.pathname);
    const key = [page, kind, category].join('/');
    const now = Date.now();
    if ((recent.get(key) ?? 0) > now) return;
    recent.set(key, now + 60_000);
    void fetch(env.apiBaseUrl + '/api/v1/performance/failures', {
      method: 'POST', keepalive: true, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, kind, category }),
    }).catch(() => {});
  } catch { /* Diagnostics are best effort, including during app startup. */ }
}

export function listenForFailures() {
  window.addEventListener('error', (event) => reportFailure('Script', event.error));
  window.addEventListener('unhandledrejection', (event) => reportFailure('Promise', event.reason));
}
