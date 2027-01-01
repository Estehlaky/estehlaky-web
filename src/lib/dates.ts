const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-04T09:30" for <input type="datetime-local">, in the person's own time zone. */
export function toLocalInput(date: Date, withSeconds = false): string {
  const minutes = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return withSeconds ? `${minutes}:${pad(date.getSeconds())}` : minutes;
}

/** The API needs an explicit offset; toISOString() gives UTC ("...Z"), which is valid. */
export function fromLocalInput(value: string, original?: string): string {
  // A datetime-local field may omit :00. Keep the original offset and sub-second precision on edits.
  if (original) {
    const displayed = toLocalInput(new Date(original), true);
    if (value === displayed || value + ':00' === displayed) return original;
  }
  return new Date(value).toISOString();
}

/** The API rejects times in the future (it allows 5 minutes of clock difference; we stay under that). */
export const isFuture = (value: string): boolean => new Date(value).getTime() > Date.now() + 4 * 60_000;

export const startOfDayIso = (yyyyMmDd: string): string => new Date(`${yyyyMmDd}T00:00:00`).toISOString();
export const endOfDayIso = (yyyyMmDd: string): string => new Date(`${yyyyMmDd}T23:59:59.999`).toISOString();
export const startOfMonthIso = (): string => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

/** "2026-12-09" for <input type="date">, in the person's own time zone. */
export const toLocalDate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayInput = (): string => toLocalDate(new Date());

/** A completed meter cycle, using the same midnight UTC boundaries as the API. */
export function completedBillingCycle(coveredThrough: string, resetDay: number, monthsBack: number) {
  const coverage = new Date(coveredThrough);
  const end = new Date(Date.UTC(coverage.getUTCFullYear(), coverage.getUTCMonth(), resetDay));
  if (end > coverage) end.setUTCMonth(end.getUTCMonth() - 1);
  end.setUTCMonth(end.getUTCMonth() - monthsBack);
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - 1);
  return { from: start.toISOString(), to: end.toISOString() };
}
