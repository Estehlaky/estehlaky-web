import i18n from './index';
import ar from './locales/ar';
import en from './locales/en';

// Loaded with the authenticated layout, before any protected route renders.
// Install both languages together so a later toggle works even when offline.
i18n.addResourceBundle('en', 'translation', en);
i18n.addResourceBundle('ar', 'translation', ar);
