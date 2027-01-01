import { Suspense } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { BrandMark } from './BrandMark';
import { useTranslation } from 'react-i18next';

type FromState = { from?: { pathname: string; search?: string } } | null;

export function Splash() {
  const { t } = useTranslation();
  return (
    <div className="splash" role="status" aria-label={t('common.loading')}>
      <BrandMark size={44} />
    </div>
  );
}

/** Everything inside requires a signed-in user; remembers where they were headed. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Suspense fallback={<Splash />}><Outlet /></Suspense>;
}

/** Sign-in and sign-up screens bounce signed-in people to where they were going. */
export function PublicOnly() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'authenticated') {
    const from = (location.state as FromState)?.from;
    return <Navigate to={from ? `${from.pathname}${from.search ?? ''}` : '/properties'} replace />;
  }
  return <Outlet />;
}
