import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { request } from '@/api/client';
import { offline } from '@/api/connection';
import { isTransient } from '@/api/errors';
import { tokens } from '@/api/tokens';
import { badgesChanged } from '../updates/badges';
import type { Message } from './contracts';
import { pendingReceipts } from './receipts';

export function useReceipts(path: string, propertyId: string | undefined, user: string,
  messages: readonly Message[] | undefined, updatedAt: number) {
  const log = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  useEffect(() => {
    const container = log.current;
    if (!container || !messages?.some(m => m.senderId !== user && m.readByMe === false)) return;
    const visible = new Set<number>();
    let disposed = false;
    let sending = false;
    let attempts = 0;
    let timer: number | undefined;
    const queue = (delay = 200) => {
      if (disposed || timer !== undefined || sending) return;
      timer = window.setTimeout(flush, delay);
    };
    async function flush() {
      timer = undefined;
      if (disposed || !messages || offline() || tokens.owner !== user) return;
      const focused = document.hasFocus() && !document.hidden && !document.querySelector('dialog[open]');
      const body = pendingReceipts(messages, user, visible, focused);
      if (!body.deliveredIds.length && !body.readIds.length) return;
      sending = true;
      try {
        await request(path + '/read', { method: 'PUT', body });
        if (tokens.owner !== user) return;
        if (body.readIds.length && !propertyId) window.dispatchEvent(new Event(badgesChanged));
        // The next snapshot also picks up reads on another device. The server merges repeats.
        await client.invalidateQueries({ queryKey: ['chat', propertyId ?? 'private', user] });
      } catch (error) {
        sending = false;
        if (isTransient(error) && attempts++ < 2 && error.status !== 429) queue(attempts * 3000);
      }
    }
    const wake = () => queue();
    // Observe the receipt line of each bubble so even a message taller than the panel
    // can become read. A hidden page can acknowledge delivery but cannot mark it read.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = Number((entry.target as HTMLElement).dataset.incoming);
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) visible.add(id);
        else visible.delete(id);
      }
      queue();
    }, { threshold: [0, 0.5] });
    container.querySelectorAll('[data-incoming]').forEach(element => observer.observe(element));
    queue();
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('close', wake, true);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('online', wake);
      window.removeEventListener('focus', wake);
      document.removeEventListener('visibilitychange', wake);
      document.removeEventListener('close', wake, true);
    };
  }, [path, propertyId, user, messages, updatedAt, client]);
  return log;
}
