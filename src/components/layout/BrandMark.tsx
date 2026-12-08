export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="var(--brand-mark, #2347C5)" />
      <path d="M8 21a9 9 0 1 1 16 0" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 17l4.6-6.6" stroke="#F5A524" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="17" r="2.2" fill="#F5A524" />
    </svg>
  );
}
