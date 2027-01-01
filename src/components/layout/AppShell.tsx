import '@/i18n/signedIn';
import { lazy } from '@/api/pageLoad';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AppRole, useHasRole } from '@/auth/useRoles';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useBadges } from '@/features/updates/hooks';
import {
  Search,
  House,
  ChartColumn,
  Ellipsis,
  MessagesSquare,
  Bell,
  ChartNoAxesCombined,
  LogOut,
  Menu as MenuIcon,
  Receipt,
  Database,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth, useUser } from '@/auth/AuthContext';
import { PropertySwitcher } from './PropertySwitcher';
import { ListSkeleton } from '@/components/ui/feedback';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { BrandMark } from './BrandMark';
import { NavbarUpdates } from './NavbarUpdates';
import { EnvBadge } from './EnvBadge';
import { LanguageToggle, ThemeToggle } from './Toggles';

import './navigation.css';
const Find = lazy(() => import('@/features/dashboard/Cards').then((m) => ({ default: m.Find })));

export function AppShell() {
  const { t, i18n } = useTranslation();
  const { count: unread, waiting } = useBadges();
  const isSystem = useHasRole(AppRole.SystemAdministrator);
  const isAdmin = useHasRole(AppRole.Admin);
  const user = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const ar = i18n.language.startsWith('ar');
  const [search, setSearch] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const displayName = user.fullName || user.email;

  const dismissDrawer = () => {
    setNavOpen(false);
    opener.current?.focus();
  };

  // Close the mobile drawer after navigating, and on Escape.
  useEffect(() => {
    setNavOpen(false);
    setSearch(false);
  }, [location.key]);
  useEffect(() => {
    const find = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.code === 'KeyK' &&
        !document.querySelector('dialog[open], .swal2-container')
      ) {
        event.preventDefault();
        setNavOpen(false);
        setSearch(true);
      }
    };
    document.addEventListener('keydown', find);
    return () => document.removeEventListener('keydown', find);
  }, []);
  useEffect(() => {
    if (!navOpen) return;
    const focusFrame = requestAnimationFrame(() => {
      drawer.current?.querySelector<HTMLButtonElement>('.sidebar-close')?.focus({ preventScroll: true });
    });
    const mobile = window.matchMedia('(max-width: 960px)');
    const onResize = () => {
      if (!mobile.matches) setNavOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissDrawer();
      if (e.key !== 'Tab') return;
      const buttons = drawer.current?.querySelectorAll<HTMLElement>('a[href], button:enabled');
      if (!buttons?.length) return;
      const first = buttons[0],
        last = buttons[buttons.length - 1];
      if (document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    mobile.addEventListener('change', onResize);
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKey);
      mobile.removeEventListener('change', onResize);
    };
  }, [navOpen]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        {t('app.skip')}
      </a>

      <aside
        id="main-sidebar"
        ref={drawer}
        className="sidebar"
        data-open={navOpen}
        aria-label={t('nav.main')}
      >
        <div className="sidebar-top">
          <div className="brand-lockup">
            <BrandMark />
            <span>{t('app.name')}</span>
          </div>
          <IconButton label={t('nav.closeMenu')} className="sidebar-close" onClick={dismissDrawer}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </div>

        <NavLink to="/properties" end className="nav-link nav-home">
          <House size={20} />
          {ar ? 'الرئيسية' : 'Home'}
        </NavLink>
        <PropertySwitcher key={user.id} onNavigate={() => setNavOpen(false)} />

        <nav className="sidebar-nav" aria-label={t('nav.main')}>
          <NavLink to="/analytics" className="nav-link">
            <ChartColumn size={19} />
            {ar ? 'التحليلات' : 'Analytics'}
          </NavLink>
          <NavLink to="/messages" className="nav-link">
            <MessagesSquare size={18} aria-hidden="true" />
            {i18n.language === 'ar' ? 'الرسائل' : 'Messages'}
            {waiting > 0 && <span className="up-count">{waiting > 99 ? '99+' : waiting}</span>}
          </NavLink>
          <NavLink to="/planning" className="nav-link">
            <ChartNoAxesCombined size={18} aria-hidden="true" />
            {t('nav.planning')}
          </NavLink>
          <NavLink to="/notifications" className="nav-link">
            <Bell size={18} aria-hidden="true" />
            {t('nav.inbox')}
            {unread > 0 && <span className="up-count">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
          <NavLink to="/tariffs" className="nav-link">
            <Receipt size={18} aria-hidden="true" />
            {t('nav.tariffs')}
          </NavLink>
          {isSystem && (
            <NavLink to="/system/database" className="nav-link">
              <Database size={18} aria-hidden="true" />
              {ar ? 'صيانة قاعدة البيانات' : 'Database operations'}
            </NavLink>
          )}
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
        </nav>

        <div className="sidebar-user">
          <Avatar name={displayName} />
          <div className="sidebar-user-text">
            <strong dir="auto" title={displayName} className="truncate">
              {displayName}
            </strong>
            {user.fullName && (
              <span dir="ltr" title={user.email} className="truncate">
                {user.email}
              </span>
            )}
          </div>
          <IconButton label={t('nav.signOut')} className="sidebar-signout" onClick={() => void signOut()}>
            <LogOut size={18} aria-hidden="true" />
          </IconButton>
        </div>
      </aside>
      {navOpen && <div className="scrim" onClick={dismissDrawer} aria-hidden="true" />}

      <div className="shell-main">
        <header className="topbar">
          <IconButton
            ref={opener}
            aria-expanded={navOpen}
            aria-controls="main-sidebar"
            label={t('nav.openMenu')}
            className="topbar-menu"
            onClick={() => setNavOpen(true)}
          >
            <MenuIcon size={20} aria-hidden="true" />
          </IconButton>
          <button
            type="button"
            className="nav-search"
            onClick={() => setSearch(true)}
            aria-label={ar ? 'بحث' : 'Search'}
          >
            <Search size={18} />
            <span>{ar ? 'ابحث عن عقار أو عداد…' : 'Find a property or meter…'}</span>
            <kbd dir="ltr">Ctrl K</kbd>
          </button>
          <div className="topbar-spacer" />
          <NavbarUpdates key={location.key} unread={unread} waiting={waiting} />
          <EnvBadge />
          <LanguageToggle />
          <ThemeToggle />
          <Menu
            label={t('nav.userMenu')}
            trigger={<Avatar name={displayName} />}
            items={[
              {
                label: t('nav.account'),
                icon: <UserRound size={16} aria-hidden="true" />,
                onSelect: () => navigate('/account'),
              },
              {
                label: t('nav.signOut'),
                icon: <LogOut size={16} aria-hidden="true" />,
                onSelect: () => void signOut(),
              },
            ]}
          />
        </header>
        <main id="main" className="page">
          <Suspense fallback={<ListSkeleton rows={3} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <nav className="mobile-tabs" aria-label={ar ? 'التنقل السريع' : 'Quick navigation'}>
        <NavLink to="/properties">
          <House />
          {ar ? 'الرئيسية' : 'Home'}
        </NavLink>
        <NavLink to="/analytics">
          <ChartColumn />
          {ar ? 'التحليلات' : 'Analytics'}
        </NavLink>
        <NavLink to="/messages">
          <MessagesSquare />
          {ar ? 'الرسائل' : 'Messages'}
          {waiting > 0 && <b>{waiting > 99 ? '99+' : waiting}</b>}
        </NavLink>
        <NavLink to="/notifications">
          <Bell />
          {ar ? 'الإشعارات' : 'Alerts'}
          {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
        </NavLink>
        <button
          onClick={() => setNavOpen(true)}
          type="button"
          aria-controls="main-sidebar"
          aria-expanded={navOpen}
        >
          <Ellipsis />
          {ar ? 'المزيد' : 'More'}
        </button>
      </nav>
      {search && (
        <Suspense fallback={null}>
          <Find close={() => setSearch(false)} />
        </Suspense>
      )}
    </div>
  );
}
