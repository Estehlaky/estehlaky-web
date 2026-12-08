const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-04T09:30" for <input type="datetime-local">, in the person's own time zone. */
export function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The API needs an explicit offset; toISOString() gives UTC ("...Z"), which is valid. */
export const fromLocalInput = (value: string): string => new Date(value).toISOString();

/** The API rejects times in the future (it allows 5 minutes of clock difference; we stay under that). */
export const isFuture = (value: string): boolean => new Date(value).getTime() > Date.now() + 4 * 60_000;

export const startOfDayIso = (yyyyMmDd: string): string => new Date(`${yyyyMmDd}T00:00:00`).toISOString();
export const endOfDayIso = (yyyyMmDd: string): string => new Date(`${yyyyMmDd}T23:59:59.999`).toISOString();
export const startOfMonthIso = (): string => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
};
