/** The API accepts international numbers only: optional "+", no spaces or dashes, 8 to 15 digits. */
export const PHONE_PATTERN = /^\+?[1-9]\d{7,14}$/;

/**
 * People type "+20 100 123 4567" or "010 0123 4567"; the API wants "+201001234567".
 * Egyptian local mobile numbers (010, 011, 012, 015) and "0020" prefixes are converted to international form.
 * Other numbers must already include their country code.
 */
export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s\-().]/g, '');
  if (/^00[1-9]/.test(compact)) return `+${compact.slice(2)}`;
  const local = /^0(1[0125]\d{8})$/.exec(compact);
  return local ? `+20${local[1]}` : compact;
}
