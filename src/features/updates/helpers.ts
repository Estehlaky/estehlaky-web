export function internalLink(link?: string | null) {
  if (!link || !/^\/(?!\/)[a-zA-Z0-9/_#.?=&-]*$/.test(link) || link.includes('..')) return null;
  if (/^\/messages(?:\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})?$/i.test(link)) return link;
  const plan = /^\/notifications\.html#planning(?:-([\da-f-]{36}))?$/i.exec(link);
  if (plan) return plan[1] ? '/planning?resource=' + plan[1] : '/planning';
  if (link === '/notifications.html') return '/notifications';
  return /^\/(?:$|(?:notifications|planning|properties|account|admin|tariffs)(?:$|[/?#]))/.test(link) ? link : null;
}
export function monthLimit(month: string) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 7);
}
export function withinLimit(total: number, parts: (number | null)[]) {
  return parts.reduce<number>((sum, x) => sum + Math.round((x ?? 0) * 100), 0) <= Math.round(total * 100);
}
export function validDays(low: number | null, critical: number | null) {
  return (
    (low === null && critical === null) ||
    (low !== null && critical !== null && low > critical && critical >= 1 && low <= 90)
  );
}
export function validQuiet(start: number | null, end: number | null) {
  return (
    (start === null && end === null) ||
    (start !== null &&
      end !== null &&
      start !== end &&
      [start, end].every((h) => Number.isInteger(h) && h >= 0 && h <= 23))
  );
}
