import { Languages, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import { applyTheme, rememberChoice } from '@/lib/appearance';
import { setLanguage } from '@/i18n';
import { useTheme } from '@/hooks/useTheme';
import { IconButton } from '@/components/ui/Button';

/** Shows the language you would switch to, written in that language. */
export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isArabic = i18n.resolvedLanguage !== 'en';
  return (
    <button type="button" className="toggle" onClick={() => {
      const next = isArabic ? 'en' : 'ar';
      rememberChoice(user?.id, 'language', next);
      void setLanguage(next);
    }} aria-label={t('nav.switchLanguage')}>
      <Languages size={18} aria-hidden="true" />
      <span lang={isArabic ? 'en' : 'ar'}>{isArabic ? 'English' : 'العربية'}</span>
    </button>
  );
}

export function ThemeToggle() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const resolved = useTheme();
  const toggle = () => {
    const next = resolved === 'dark' ? 'light' : 'dark';
    rememberChoice(user?.id, 'theme', next);
    applyTheme(next);
  };
  return (
    <IconButton label={resolved === 'dark' ? t('nav.lightTheme') : t('nav.darkTheme')} onClick={toggle}>
      {resolved === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </IconButton>
  );
}
