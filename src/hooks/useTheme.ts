import { useSyncExternalStore } from 'react';

const query = '(prefers-color-scheme: dark)';
function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  window.addEventListener('estehlaky-theme', onChange);
  return () => {
    media.removeEventListener('change', onChange);
    window.removeEventListener('estehlaky-theme', onChange);
  };
}

function resolvedTheme() {
  const pref = document.documentElement.dataset.theme;
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia(query).matches ? 'dark' : 'light';
}

export function useTheme() {
  return useSyncExternalStore(subscribe, resolvedTheme);
}
