import { z } from 'zod';
import type { TariffDto } from '../../api/types';

// Derive a display-only rate table. Never persist the HTTP response, notes, names, reviewer IDs or credentials.
const rate = z.object({
  id: z.string().uuid(), category: z.enum(['Household', 'Commercial', 'CodeMeter']),
  billingMode: z.enum(['Prepaid', 'Postpaid']), effectiveFrom: z.string().datetime({ offset: true }),
  createdAt: z.string().datetime({ offset: true }), isVerified: z.boolean(),
  tiers: z.array(z.object({
    order: z.number().int(), fromKwh: z.number(), upToKwh: z.number().nullable(),
    pricePerKwh: z.number(), serviceFee: z.number(), pricedFromKwh: z.number(),
  })).max(256),
});
const snapshot = z.object({ checked: z.number().int(), rates: z.array(rate).max(500) });
export const publicRates = (rows: unknown, checked: number) => snapshot.safeParse({ checked, rates: rows }).data;
const day = 86_400_000;

async function digest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

type Entry = { key: string; data: string; checksum: string; expires: number };
async function table<T>(work: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('estehlaky-rates-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('rates', { keyPath: 'key' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = open.onblocked = () => reject(new Error('Local rates unavailable'));
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('rates', 'readwrite');
      const result = work(tx.objectStore('rates'));
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = tx.onerror = () => reject(new Error('Local rates unavailable'));
    });
  } finally { db.close(); }
}

export async function rememberRates(scope: string, rows: TariffDto[], session: AbortSignal) {
  try {
    const value = publicRates(rows, Date.now());
    if (!value) return;
    const data = JSON.stringify(value);
    if (data.length > 256 * 1024) return;
    const key = await digest(scope);
    const checksum = await digest(key + data);
    await table(store => {
      session.throwIfAborted();
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (row.value.expires < Date.now()) row.delete();
        row.continue();
      };
      return store.put({ key, data, checksum, expires: value.checked + day });
    });
  } catch { /* Optional. Browser storage restrictions must never interrupt a read. */ }
}

export async function recallRates(scope: string) {
  try {
    const key = await digest(scope);
    const row: Entry | undefined = await table(store => store.get(key));
    if (!row || row.key !== key || typeof row.data !== 'string' || row.data.length > 256 * 1024 ||
        row.expires <= Date.now() || await digest(key + row.data) !== row.checksum) return null;
    const { rates, checked } = snapshot.parse(JSON.parse(row.data));
    if (checked > Date.now() || checked + day <= Date.now()) return null;
    return { checked, rows: rates.map(r => ({ ...r, note: null, verifiedAt: null, verifiedByUserId: null })) };
  } catch { return null; }
}

export async function forgetRates() {
  try { await table(store => store.clear()); } catch { /* Unavailable storage is equivalent to no snapshot. */ }
}
