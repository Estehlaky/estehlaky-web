import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Language } from '@/api/types';
import ar from './locales/public-ar';
import en from './locales/public-en';

const KEY = 'estehlaky.lang';

function stored(): Language {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

/** Keeps <html lang dir> in sync, which is what drives RTL layout via CSS logical properties. */
function applyToDocument(lng: string): void {
  const lang: Language = lng === 'en' ? 'en' : 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: stored(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', applyToDocument);
applyToDocument(i18n.language);

export function setLanguage(lang: Language): Promise<unknown> {
  return i18n.changeLanguage(lang);
}

export default i18n;
