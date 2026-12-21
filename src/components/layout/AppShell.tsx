import { useEffect, useState } from 'react';
import { AppRole, useHasRole } from '@/auth/useRoles';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useUnread } from '@/features/updates/hooks';
import { Bell, ChartNoAxesCombined, Building2, LogOut, Menu as MenuIcon, Receipt, ShieldCheck, UserRound, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth, useUser } from '@/auth/AuthContext';
import { useProperties } from '@/features/properties/queries';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { BrandMark } from './BrandMark';
import { EnvBadge } from './EnvBadge';
import { LanguageToggle, ThemeToggle } from './Toggles';

export function AppShell() {
  const { t } = useTranslation();
  const unread = useUnread();
  const isAdmin = useHasRole(AppRole.Admin);
  const user = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const properties = useProperties();
  const displayName = user.fullName || user.email;

  // Close the mobile drawer after navigating, and on Escape.
  useEffect(() => setNavOpen(false), [location.pathname]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        {t('app.skip')}
      </a>

      <aside className="sidebar" data-open={navOpen} aria-label={t('nav.main')}>
        <div className="sidebar-top">
          <div className="brand-lockup">
            <BrandMark />
            <span>{t('app.name')}</span>
          </div>
          <IconButton label={t('nav.closeMenu')} className="sidebar-close" onClick={() => setNavOpen(false)}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/properties" end className="nav-link">
            <Building2 size={18} aria-hidden="true" />
            {t('nav.properties')}
          </NavLink>
          <NavLink to="/planning" className="nav-link">
            <ChartNoAxesCombined size={18} aria-hidden="true" />{t('nav.planning')}
          </NavLink>
          <NavLink to="/notifications" className="nav-link">
            <Bell size={18} aria-hidden="true" />{t('nav.inbox')}
            {unread > 0 && <span className="up-count">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
          <NavLink to="/tariffs" className="nav-link">
            <Receipt size={18} aria-hidden="true" />
            {t('nav.tariffs')}
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className="nav-link">
              <ShieldCheck size={18} aria-hidden="true" />
              {t('nav.admin')}
            </NavLink>
          )}
          <NavLink to="/account" className="nav-link">
            <UserRound size={18} aria-hidden="true" />
            {t('nav.account')}
          </NavLink>

          {properties.data && properties.data.length > 0 && (
            <>
              <p className="nav-group">{t('nav.yourProperties')}</p>
              {properties.data.slice(0, 8).map((p) => (
                <NavLink key={p.id} to={`/properties/${p.id}`} className="nav-link nav-link-sub">
                  <Avatar name={p.name} square />
                  <span className="truncate">{p.name}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-user">
          <Avatar name={displayName} />
          <div className="sidebar-user-text">
            <strong className="truncate">{displayName}</strong>
            {user.fullName && <span className="truncate">{user.email}</span>}
          </div>
          <IconButton label={t('nav.signOut')} className="sidebar-signout" onClick={() => void signOut()}>
            <LogOut size={18} aria-hidden="true" />
          </IconButton>
        </div>
      </aside>
      {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <div className="shell-main">
        <header className="topbar">
          <IconButton label={t('nav.openMenu')} className="topbar-menu" onClick={() => setNavOpen(true)}>
            <MenuIcon size={20} aria-hidden="true" />
          </IconButton>
          <div className="topbar-spacer" />
          <NavLink to="/notifications" className="up-bell" aria-label={t('nav.inbox') + ' (' + unread + ')'}>
            <Bell size={19}/>{unread > 0 && <span aria-hidden="true"/>}
          </NavLink>
          <EnvBadge />
          <LanguageToggle />
          <ThemeToggle />
          <Menu
            label={t('nav.userMenu')}
            trigger={<Avatar name={displayName} />}
            items={[
              { label: t('nav.account'), icon: <UserRound size={16} aria-hidden="true" />, onSelect: () => navigate('/account') },
              { label: t('nav.signOut'), icon: <LogOut size={16} aria-hidden="true" />, onSelect: () => void signOut() },
            ]}
          />
        </header>
        <main id="main" className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
