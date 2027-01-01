// Count only reported cash balances. Missing readings must not turn into a zero balance.
export function balanceOf(meters: readonly { balance: number | null; sinceReading: number }[]) {
  const cash = meters.filter((m) => m.balance != null);
  return {
    total: cash.length ? cash.reduce((sum, m) => sum + Math.round(m.balance! * 100), 0) / 100 : null,
    count: cash.length,
    estimated: cash.some((m) => m.sinceReading > 0),
  };
}
// Property summaries show only measured cash. Later credits stay visible in the activity breakdown.
export function recordedBalance(meters: readonly { balance: number | null; sinceReading: number }[]) {
  return balanceOf(meters.map(m => ({
    balance: m.balance == null ? null : m.balance - m.sinceReading, sinceReading: 0,
  })));
}
export function trend(meters: readonly { monthlyRecharges: number[] }[]) {
  return Array.from(
    { length: 6 },
    (_, i) => meters.reduce((sum, m) => sum + Math.round((m.monthlyRecharges[i] ?? 0) * 100), 0) / 100,
  );
}

// A top-up alone gives no information about the remaining prepaid balance.
export function missingBalance(meters: readonly { prepaid: boolean; unit: string }[]) {
  if (!meters.length) return 'empty';
  const prepaid = meters.filter((m) => m.prepaid);
  if (!prepaid.length) return 'postpaid';
  if (prepaid.some((m) => m.unit === 'Egp' || m.unit.endsWith('AndEgp'))) return 'unread';
  if (prepaid.length !== meters.length) return 'mixed';
  return 'units';
}
