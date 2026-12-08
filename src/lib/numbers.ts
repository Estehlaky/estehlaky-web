/**
 * People type numbers in many ways: Arabic-Indic digits (٣٫٥), a comma as the decimal mark, stray spaces.
 * Normalise first, then validate: the API wants plain JSON numbers with at most two decimals.
 */
export function normalizeNumber(input: string): string {
  return input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.')
    .replace(/[٬\s]/g, '');
}

export function isDecimal(input: string, maxDecimals = 2): boolean {
  return new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`).test(normalizeNumber(input));
}

export function parseDecimal(input: string): number | null {
  const n = normalizeNumber(input);
  return n === '' || Number.isNaN(Number(n)) ? null : Number(n);
}
