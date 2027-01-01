import { isDecimal, parseDecimal } from '../../lib/numbers.ts';

export function parseOpening(draft: { value: string; cash: string; date: string }, dual: boolean) {
  const valid = (raw: string) => isDecimal(raw) && (parseDecimal(raw) ?? Infinity) <= 1_000_000_000;
  if (!valid(draft.value) || (dual && !valid(draft.cash))) return 'amount';
  const at = draft.date ? Date.parse(draft.date) : undefined;
  if (at !== undefined && (!Number.isFinite(at) || at < Date.UTC(2000, 0, 1) || at > Date.now())) return 'date';
  return {
    value: parseDecimal(draft.value)!,
    secondaryValue: dual ? parseDecimal(draft.cash)! : undefined,
    observedAt: at === undefined ? undefined : new Date(at).toISOString(),
  };
}
