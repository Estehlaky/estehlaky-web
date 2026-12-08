import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandMark } from './BrandMark';
import { EnvBadge } from './EnvBadge';
import { Gauge } from './Gauge';
import { LanguageToggle, ThemeToggle } from './Toggles';

export function AuthLayout() {
  const { t } = useTranslation();
  return (
    <div className="auth">
      <aside className="auth-brand">
        <div className="brand-lockup">
          <BrandMark size={36} />
          <span>{t('app.name')}</span>
        </div>
        <Gauge />
        <div className="auth-pitch">
          <p className="auth-tagline">{t('auth.tagline')}</p>
          <p className="auth-sub">{t('auth.taglineSub')}</p>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-tools">
          <div className="brand-lockup brand-lockup-compact">
            <BrandMark size={28} />
            <span>{t('app.name')}</span>
          </div>
          <div className="row">
            <EnvBadge />
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <div className="auth-card">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function AuthHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="auth-header">
      <h1>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </header>
  );
}
