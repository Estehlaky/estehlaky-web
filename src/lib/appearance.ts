import type { UserDto, Language } from '@/api/types';
import { setLanguage } from '@/i18n';

export type ThemePreference = 'system' | 'light' | 'dark';
type Choices = { language: Language; theme: ThemePreference };
export const themeName = (value: UserDto['theme']): ThemePreference => {
  const name = String(value).toLowerCase();
  if (name === 'light' || name === '1') return 'light';
  if (name === 'dark' || name === '2') return 'dark';
  return 'system';
};

// boot.js reads the last rendered values. Only explicit navbar choices override the account.
function key(userId: string, field: keyof Choices) {
  return 'estehlaky.display.' + userId + '.' + field;
}

export function rememberChoice<K extends keyof Choices>(userId: string | undefined, field: K, value?: Choices[K]) {
  if (!userId) return;
  try {
    if (value === undefined) localStorage.removeItem(key(userId, field));
    else localStorage.setItem(key(userId, field), value);
  } catch { /* Private browsing may block storage. The current document still updates. */ }
}

export function applyTheme(theme: ThemePreference) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('estehlaky.theme', theme); } catch { /* best effort */ }
  window.dispatchEvent(new Event('estehlaky-theme'));
}

export function applyAppearance(user: UserDto) {
  let language = user.preferredLanguage;
  let theme = themeName(user.theme);
  try {
    const localLanguage = localStorage.getItem(key(user.id, 'language'));
    const localTheme = localStorage.getItem(key(user.id, 'theme'));
    if (localLanguage === 'ar' || localLanguage === 'en') language = localLanguage;
    if (localTheme === 'light' || localTheme === 'dark') theme = localTheme;
  } catch { /* use the profile defaults */ }
  void setLanguage(language === 'en' ? 'en' : 'ar');
  applyTheme(theme);
}
