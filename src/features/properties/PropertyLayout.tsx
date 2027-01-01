import { useAccess } from './chat';
import { Link, Outlet, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError, isTransient } from '@/api/errors';
import { Avatar } from '@/components/ui/Avatar';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import type { PropertyContext } from './propertyContext';
import { useProperty } from './queries';

export function PropertyLayout() {
  const { t, i18n } = useTranslation();
  const { propertyId = '' } = useParams();
  const access = useAccess(propertyId);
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

  if (!query.data || (query.isError && !isTransient(query.error))) {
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

  if (access.isPending) return <Skeleton className="sk-line" />;
  if (!access.data || (access.isError && !isTransient(access.error)))
    return <ErrorState message={errorMessage(access.error, t)} onRetry={() => void access.refetch()} />;
  const property = { ...query.data, actions: access.data.actions, editOwnRecord: access.data.editOwnRecord };
  const tabs = [
    { to: 'overview', label: i18n.language === 'ar' ? 'نظرة عامة' : 'Overview' },
    { to: 'members', label: t('properties.tabs.members') },
    { to: 'chat', label: i18n.language === 'ar' ? 'المحادثة' : 'Chat' },
    { to: 'electricity', label: t('properties.tabs.electricity') },
    { to: 'water', label: t('volume.water') },
    { to: 'gas', label: t('volume.gas') },
    ...(property.actions?.includes('InviteTenantOrViewer')
      ? [{ to: 'invitations', label: t('properties.tabs.invitations') }]
      : []),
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
