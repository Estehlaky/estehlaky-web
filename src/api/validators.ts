// Only retain raw, immutable JSON in the current login's memory. Query data may have been normalized or edited.
type Copy = { raw: string; tag: string };
const sessions = new WeakMap<AbortSignal, Map<string, Copy>>();
const maxEntries = 24;
const maxLength = 256 * 1024;
const eligible = /\/api\/v1\/(?:properties\/page|planning\/(?:budgets\/[^/]+|meters\/[^/]+\/recommendations)|(?:gas|water|electricity)\/(?:tariffs|properties\/[^/]+\/meters\/page|meters\/[^/]+\/analytics\/summary))$/;

async function fingerprint(raw: string) {
  try {
    const bytes = new TextEncoder().encode(raw);
    const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return 'W/"' + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') + '"';
  } catch {
    // Plain HTTP development sites may not have Web Crypto. A regular GET is always available.
    return null;
  }
}

export function validation(url: string, init: RequestInit, session?: AbortSignal) {
  if (!session || session.aborted || !globalThis.crypto?.subtle ||
      (init.method ?? 'GET') !== 'GET' || !eligible.test(url.split('?')[0])) return;
  const headers = new Headers(init.headers);
  const key = JSON.stringify([url, headers.get('Accept-Language')]);
  const copies = sessions.get(session) ?? new Map<string, Copy>();
  if (!sessions.has(session)) {
    sessions.set(session, copies);
    session.addEventListener('abort', () => copies.clear(), { once: true });
  }
  const previous = copies.get(key);
  return {
    async fetch(signal: AbortSignal) {
      // Verify the actual saved bytes before offering the validator. A missing copy can never satisfy a 304.
      const valid = previous && await fingerprint(previous.raw) === previous.tag;
      signal.throwIfAborted();
      if (valid) headers.set('If-None-Match', previous.tag);
      const response = await fetch(url, { ...init, headers, signal, cache: 'no-store' });
      if (response.status === 304) {
        if (valid && response.headers.get('ETag') === previous.tag && copies.get(key) === previous)
          return new Response(previous.raw, { headers: { ETag: previous.tag } });
        // A proxy stripped or changed the validator, or a concurrent read evicted this entry.
        signal.throwIfAborted();
        return fetch(url, { ...init, signal, cache: 'no-store' });
      }
      return response;
    },
    forget() {
      if (copies.get(key) === previous) copies.delete(key);
    },
    save(raw: string, tag: string | null) {
      if (session.aborted || copies.get(key) !== previous) return;
      copies.delete(key);
      if (!tag || !/^W\/"[0-9a-f]{64}"$/.test(tag) || raw.length > maxLength) return;
      copies.set(key, { raw, tag });
      if (copies.size > maxEntries) copies.delete(copies.keys().next().value!);
    },
  };
}
