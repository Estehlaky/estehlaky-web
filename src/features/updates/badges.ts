// Share only two numbers within this origin, API and account. Keep SignalR per tab for its open screens.
export type Badges = { count: number; waiting: number };
export const badgesChanged = 'estehlaky-badges-changed';

export function isBadges(input: unknown): input is Badges {
  if (!input || typeof input !== 'object') return false;
  const { count, waiting } = input as Badges;
  return Number.isSafeInteger(count) && count >= 0 && Number.isSafeInteger(waiting) && waiting >= 0;
}

export function badgeDelay(connected: boolean, failures: number) {
  return failures > 0 ? Math.min(300_000, 30_000 * 2 ** Math.min(4, failures - 1))
    : connected ? 300_000 : 30_000;
}

export function startBadges(scope: string, active: () => boolean, fetchPair: (signal: AbortSignal) => Promise<unknown>,
  display: (value: Badges) => void, retryEvent: string) {
  const key = 'estehlaky.badges.v1.' + scope;
  let channel: BroadcastChannel | undefined;
  try { channel = new BroadcastChannel(key); } catch { /* Private browsing or unsupported browser. */ }
  let lifetime: AbortController | undefined;
  let request: AbortController | undefined;
  let leader = false;
  let connected = false;
  let dirty = false;
  let closed = false;
  let failures = 0;
  let last: Badges | undefined;
  let lastAttempt = 0;
  let timer: number | undefined;
  const available = () => !closed && active() && !document.hidden && navigator.onLine !== false;

  function schedule(delay: number) {
    window.clearTimeout(timer);
    if (leader && available()) timer = window.setTimeout(() => void refresh(), delay);
  }
  function next() {
    if (!request) schedule(Math.max(0, lastAttempt + badgeDelay(connected, failures) - Date.now()));
  }

  async function refresh() {
    if (!leader || !available() || request) return;
    const own = new AbortController();
    request = own;
    dirty = false;
    try {
      const pair = await fetchPair(own.signal);
      if (!available() || own.signal.aborted || !leader) return;
      if (!isBadges(pair)) throw new Error('Invalid badge counts');
      failures = 0;
      last = { count: pair.count, waiting: pair.waiting };
      display(last);
      channel?.postMessage(last);
    } catch {
      if (!own.signal.aborted) failures++;
    } finally {
      if (request === own) {
        request = undefined;
        lastAttempt = Date.now();
        if (dirty && !failures) schedule(160);
        else next();
      }
    }
  }

  function hint() {
    if (!leader) return;
    // Bursts and the same event seen by multiple tabs should cost a single read.
    if (dirty || failures) return;
    dirty = true;
    if (!request) schedule(160);
  }
  function change() {
    if (!active() || closed) return;
    if (leader) hint();
    else channel?.postMessage('changed');
  }
  if (channel) channel.onmessage = ({ data }) => {
    if (closed || !active()) return;
    if (leader) {
      if (data === 'changed') hint();
      if (data === 'hello' && last) channel?.postMessage(last);
    } else if (isBadges(data)) {
      last = { count: data.count, waiting: data.waiting };
      display(last);
    }
  };

  function pause() {
    lifetime?.abort();
    lifetime = undefined;
    leader = false;
    dirty = false;
    window.clearTimeout(timer);
    request?.abort();
    request = undefined;
  }
  function resume() {
    if (!available()) return pause();
    if (lifetime) return;
    const own = new AbortController();
    lifetime = own;
    function claim() {
      if (own.signal.aborted || !available()) return;
      leader = true;
      last = undefined;
      lastAttempt = 0;
      failures = 0;
      schedule(0);
    }
    try {
      if (!channel || !navigator.locks) return claim();
      channel.postMessage('hello');
      // Waiters take over automatically on close, bfcache navigation, hide or logout.
      void navigator.locks.request(key, { signal: own.signal }, async () => {
        if (own.signal.aborted || !available()) return;
        claim();
        await new Promise<void>(done => own.signal.addEventListener('abort', () => done(), { once: true }));
      }).catch(() => { if (!own.signal.aborted) claim(); });
    } catch {
      // Some privacy configurations throw when the locks property itself is accessed.
      claim();
    }
  }
  function retry() {
    if (leader) {
      failures = 0;
      if (!request) schedule(0);
    } else if (lifetime) change();
    else resume();
  }

  window.addEventListener(badgesChanged, change);
  window.addEventListener(retryEvent, retry);
  window.addEventListener('offline', pause);
  window.addEventListener('online', resume);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  document.addEventListener('visibilitychange', resume);
  resume();
  return {
    change,
    connection(up: boolean, recover = false) {
      connected = up;
      if (!leader || !available()) return;
      if (up && recover) {
        failures = 0;
        hint();
      } else if (!dirty && lastAttempt) next();
    },
    close() {
      closed = true;
      pause();
      channel?.close();
      window.removeEventListener(badgesChanged, change);
      window.removeEventListener(retryEvent, retry);
      window.removeEventListener('offline', pause);
      window.removeEventListener('online', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    },
  };
}
