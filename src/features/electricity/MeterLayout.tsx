import { Link, Navigate, Outlet, useParams } from 'react-router-dom';
import { ArrowLeft, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError, isTransient } from '@/api/errors';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import { usePropertyContext } from '@/features/properties/propertyContext';
import { useLabels } from './labels';
import type { MeterContext } from './meterContext';
import { useMeter } from './queries';

export function MeterLayout() {
  const { t } = useTranslation();
  const { meterId = '' } = useParams();
  const { property } = usePropertyContext();
  const labels = useLabels();
  const query = useMeter(meterId);
  useDocumentTitle(query.data ? `${query.data.label} - ${property.name}` : undefined);

  const back = (
    <Link to={`/properties/${property.id}/electricity`} className="back-link">
      <ArrowLeft size={16} className="flip" aria-hidden="true" />
      {t('electricity.back')}
    </Link>
  );

  if (query.isPending) {
    return (
      <>
        {back}
        <div className="meter-head" role="status" aria-label={t('common.loading')}>
          <Skeleton className="sk-avatar" />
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
        <ErrorState message={gone ? t('electricity.unavailable') : errorMessage(query.error, t)} onRetry={gone ? undefined : () => void query.refetch()} />
      </>
    );
  }

  const meter = query.data;
  if (meter.propertyId !== property.id) return <Navigate to={`/properties/${property.id}/electricity`} replace />;
  const prepaid = meter.billingMode === 'Prepaid';
  const tabs = [
    { to: 'readings', label: t('electricity.tabs.readings') },
    ...(prepaid ? [{ to: 'recharges', label: t('electricity.tabs.recharges') }] : []),
    { to: 'appliances', label: t('electricity.tabs.appliances') },
    { to: `/planning?resource=${meter.id}`, label: t('nav.planning') },
    { to: 'analytics', label: t('electricity.tabs.analytics') },
    { to: 'pricing', label: t('electricity.tabs.pricing') },
    { to: 'settings', label: t('electricity.tabs.settings') },
  ];

  return (
    <div className="stack-lg">
      <div>
        {back}
        <header className="meter-head">
          <span className="device-icon device-icon-lg" aria-hidden="true">
            <Zap size={24} />
          </span>
          <div className="property-head-text">
            <h2 className="meter-title truncate">{meter.label}</h2>
            <div className="row">
              <span className={prepaid ? 'badge badge-manager' : 'badge badge-viewer'}>{labels.billing[meter.billingMode]}</span>
              <span className="badge badge-viewer">{labels.unit[meter.unit]}</span>
              <span className="badge badge-viewer">{labels.category[meter.category]}</span>
            </div>
          </div>
        </header>
        <Tabs items={tabs} label={t('electricity.tabs.label')} />
      </div>
      <Outlet context={{ property, meter } satisfies MeterContext} />
    </div>
  );
}
