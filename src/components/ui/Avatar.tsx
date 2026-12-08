import { cn } from '@/lib/cn';

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0])[0] ?? '?';
  const second = words.length > 1 ? (Array.from(words[1])[0] ?? '') : '';
  return (first + second).toUpperCase();
}

/** Stable hue per name so the same person always looks the same across lists. */
function hue(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}

export function Avatar({ name, size = 'md', square = false }: { name: string; size?: 'md' | 'lg'; square?: boolean }) {
  const h = hue(name);
  return (
    <span
      className={cn('avatar', size === 'lg' && 'avatar-lg', square && 'avatar-square')}
      style={{
        background: `light-dark(hsl(${h} 55% 90%), hsl(${h} 35% 24%))`,
        color: `light-dark(hsl(${h} 55% 24%), hsl(${h} 70% 86%))`,
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
