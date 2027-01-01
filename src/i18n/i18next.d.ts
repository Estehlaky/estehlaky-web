import 'i18next';
import type publicEn from './locales/public-en';
import type en from './locales/en';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof publicEn & typeof en };
  }
}
