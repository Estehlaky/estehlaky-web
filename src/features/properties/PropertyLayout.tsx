import { Link, Outlet, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/errors';
import { Avatar } from '@/components/ui/Avatar';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import { canManage } from '@/lib/roles';
import type { PropertyContext } from './propertyContext';
import { useProperty } from './queries';

export function PropertyLayout() {
  const { t } = useTranslation();
  const { propertyId = '' } = useParams();
  const query = useProperty(propertyId);
  useDocumentTitle(query.data?.name);

  const back = (
    <Link to="/properties" className="back-link">
      <ArrowLeft size={16} className="flip" aria-hidden="true" />
      {t('nav.properties')}
    </Link>
  );

  if (query.isPending) {
    return (
      <>
        {back}
        <div className="property-head" role="status" aria-label={t('common.loading')}>
          <Skeleton className="sk-avatar sk-avatar-lg" />
          <Skeleton className="sk-line sk-line-xl" />
        </div>
      </>
    );
  }

  if (query.isError) {
    const gone = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 403);
    return (
      <>
        {back}
        <ErrorState
          message={gone ? t('properties.unavailable') : errorMessage(query.error, t)}
          onRetry={gone ? undefined : () => void query.refetch()}
        />
      </>
    );
  }

  const property = query.data;
  const tabs = [
    { to: 'members', label: t('properties.tabs.members') },
    { to: 'electricity', label: t('properties.tabs.electricity') },
    { to: 'water', label: t('volume.water') },
    { to: 'gas', label: t('volume.gas') },
    ...(canManage(property.myRole) ? [{ to: 'invitations', label: t('properties.tabs.invitations') }] : []),
    { to: `/planning?resource=${property.id}`, label: t('nav.planning') },
    { to: 'settings', label: t('properties.tabs.settings') },
  ];

  return (
    <>
      {back}
      <header className="property-head">
        <Avatar name={property.name} size="lg" square />
        <div className="property-head-text">
          <h1 className="truncate">{property.name}</h1>
          <div className="row">
            <RoleBadge role={property.myRole} />
            <span className="muted">
              {t('properties.memberCount')}: {property.memberCount}
            </span>
          </div>
        </div>
      </header>
      <Tabs items={tabs} label={t('properties.tabs.label')} />
      <div className="tab-panel">
        <Outlet context={{ property } satisfies PropertyContext} />
      </div>
    </>
  );
}
