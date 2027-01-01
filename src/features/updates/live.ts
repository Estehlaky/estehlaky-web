import { tariffAffected } from '@/api/readPolicy';
import type { QueryClient } from '@tanstack/react-query';
import type { HubConnection } from '@microsoft/signalr';
import { createChime } from './sounds';
import { env } from '@/config/env';
import { startBadges, type Badges } from './badges';
import { refreshSession, request } from '@/api/client';
import { offline, retryEvent, setLiveDown } from '@/api/connection';
import { tokens } from '@/api/tokens';
import { claimsFromToken } from '@/lib/jwt';

// SignalR events are hints. Recover authoritative state after a gap, including initial start failures.
export function connectUpdates(client: QueryClient, userId: string, display: (pair: Badges) => void) {
  let closed = false;
  let connecting = false;
  let attempts = 0;
  let connectedBefore = false;
  let hub: HubConnection | undefined;
  let retryTimer: number | undefined;
  let batchTimer: number | undefined;
  let syncing = false;
  let resuming = false;
  let pendingEvent = false;
  let hiddenAt = Date.now();
  const pending = new Set<string>();
  const chime = createChime();
  const active = () => !closed && tokens.owner === userId;

  const badges = startBadges(JSON.stringify([env.apiBaseUrl, userId]), active,
    signal => request('/api/v1/notifications/badges', { signal }), display, retryEvent);

  function enqueue(...topics: string[]) {
    pendingEvent = true;
    schedule(...topics);
  }

  function schedule(...topics: string[]) {
    if (!active() || offline()) return;
    topics.forEach((topic) => pending.add(topic));
    if (syncing || batchTimer !== undefined) return;
    batchTimer = window.setTimeout(async () => {
      batchTimer = undefined;
      if (!active() || offline()) return;
      const replace = pendingEvent;
      pendingEvent = false;
      const batch = new Set(pending);
      pending.clear();
      syncing = true;
      try {
        // A live event may arrive while the reconnect read is already in flight.
        // Replace that read so an older snapshot cannot swallow a new message.
        await client.invalidateQueries({
          predicate: ({ queryKey }) => {
            const [key, scope] = queryKey;
            if (batch.has(String(key)) || (key === 'chat' && batch.has('chat/' + String(scope)))) return true;
            for (const topic of batch)
              if (topic.startsWith('tariff/') && tariffAffected(queryKey, topic.slice(7))) return true;
            return false;
          },
        }, { cancelRefetch: replace });
      } finally {
        syncing = false;
        if (pending.size) schedule();
      }
    }, 250);
  }

  function reconnect() {
    if (!active()) return;
    badges.connection(false);
    setLiveDown(true);
    if (offline() || retryTimer !== undefined) return;
    const base = Math.min(60000, 1000 * 2 ** Math.min(attempts++, 6));
    retryTimer = window.setTimeout(wake, base * (0.8 + Math.random() * 0.4));
  }

  async function start() {
    if (connecting || hub || !active() || offline()) return;
    connecting = true;
    try {
      const { HubConnectionBuilder, HttpTransportType, LogLevel } = await import('@microsoft/signalr');
      if (!active() || offline()) return;
      const exp = claimsFromToken(tokens.access).exp;
      if (typeof exp === 'number' && exp * 1000 <= Date.now() + 5000 && tokens.canRefresh)
        await refreshSession();
      if (!active() || offline()) return;
      // Browser WebSockets use a query credential. Limit upgrades to TLS and never log the hub URL.
      const current = new HubConnectionBuilder()
        .withUrl(env.apiBaseUrl + '/hubs/notifications', {
          accessTokenFactory: () => active() ? tokens.access ?? '' : '',
          transport: new URL(env.apiBaseUrl || location.origin).protocol === 'https:'
            ? HttpTransportType.WebSockets | HttpTransportType.LongPolling
            : HttpTransportType.LongPolling,
          withCredentials: false,
          timeout: 30000,
        })
        .configureLogging(LogLevel.None)
        .build();
      hub = current;
      let backplane = true;
      current.on('BackplaneChanged', (up: boolean) => {
        if (hub !== current || !active()) return;
        backplane = up;
        badges.connection(up, up);
        if (up) enqueue('chat', 'inbox', 'notice-scopes');
      });
      current.on('InboxChanged', () => {
        if (hub !== current) return;
        badges.change();
        enqueue('inbox');
      });
      current.on('NotificationCreated', (event: { notificationId?: string }) => {
        if (hub !== current) return;
        badges.change();
        // This privacy-preserving signal contains only an inbox ID. A new-device
        // alert must not trigger a reload of the property, meter or report pages.
        enqueue('inbox');
        if (active() && hub === current && !offline()) chime('notification', event?.notificationId);
      });
      current.on('ChatMessageReceived', (event: { messageId?: string }) => {
        if (active() && hub === current && !offline()) chime('message', event?.messageId);
      });
      current.on('TariffsChanged', (utility: string) => {
        if (hub === current && ['gas', 'water', 'electricity'].includes(utility)) {
          void import('../tariffs/snapshot').then(m => m.forgetRates()).catch(() => {});
          enqueue('tariff/' + utility);
        }
      });
      current.on('PrivateChanged', () => {
        if (hub !== current) return;
        badges.change();
        enqueue('chat/private');
      });
      current.on('PropertyChanged', (id: string) => enqueue('chat/' + id));
      current.on('ChatTyping', (detail: unknown) => {
        if (active() && hub === current && !offline())
          window.dispatchEvent(new CustomEvent('chat-typing', { detail }));
      });
      current.onclose(() => {
        if (hub !== current) return;
        hub = undefined;
        reconnect();
      });
      await current.start();
      if (!active() || offline() || hub !== current) {
        await current.stop();
        return;
      }
      const recovering = connectedBefore || attempts > 0;
      connectedBefore = true;
      attempts = 0;
      setLiveDown(false);
      badges.connection(backplane, recovering && !resuming);
      // Browser reconnect already refetches the active reads. A hub-only outage
      // needs its own sync. A real event always supersedes an older snapshot.
      if (recovering && !resuming)
        schedule('inbox', 'chat', 'notice-scopes', 'properties', 'electricity', 'volume', 'advice', 'budgets', 'tariffs');
      resuming = false;
    } catch {
      hub = undefined;
      resuming = false;
      reconnect();
    } finally {
      connecting = false;
      if (active() && !offline() && !hub) reconnect();
    }
  }

  function wake() {
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
    void start();
  }
  function disconnect() {
    resuming = true;
    window.clearTimeout(batchTimer);
    batchTimer = undefined;
    pending.clear();
    pendingEvent = false;
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
    const old = hub;
    hub = undefined;
    void old?.stop().catch(() => {});
    badges.connection(false);
    setLiveDown(!closed);
  }
  function visibility() {
    if (document.hidden) hiddenAt = Date.now();
    else if (Date.now() - hiddenAt > 15000) {
      wake();
      enqueue('inbox', 'chat', 'notice-scopes', 'advice', 'budgets');
    }
  }
  window.addEventListener('online', wake);
  window.addEventListener('offline', disconnect);
  window.addEventListener(retryEvent, wake);
  document.addEventListener('visibilitychange', visibility);
  wake();
  return () => {
    closed = true;
    badges.close();
    window.removeEventListener('online', wake);
    window.removeEventListener('offline', disconnect);
    window.removeEventListener(retryEvent, wake);
    document.removeEventListener('visibilitychange', visibility);
    window.clearTimeout(batchTimer);
    disconnect();
  };
}
