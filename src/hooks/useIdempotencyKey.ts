import { newId } from '@/lib/newId';
import { useMemo, useRef } from 'react';

/**
 * The API requires an Idempotency-Key on creates: a new GUID per user action. A retry with the same key and the same
 * body returns the first answer, so a flaky network or a double tap can never record money or a reading twice.
 * Same body as the last attempt reuses its key (a safe retry); a changed body gets a fresh key.
 */
export function useIdempotencyKey() {
  const last = useRef<{ key: string; body: string } | null>(null);
  return useMemo(
    () => ({
      keyFor(body: unknown): string {
        const json = JSON.stringify(body);
        if (last.current?.body !== json) last.current = { key: newId(), body: json };
        return last.current.key;
      },
      done() {
        last.current = null;
      },
    }),
    [],
  );
}
