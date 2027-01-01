import { Lock } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppRole, useHasRole } from '@/auth/useRoles';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/ui/feedback';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AdminLayout() {
  const { t, i18n } = useTranslation();
  useDocumentTitle(t('admin.title'));
  // Display only: the API refuses everyone who is not an administrator, whatever this page shows.
  const isAdmin = useHasRole(AppRole.Admin);

  if (!isAdmin)
    return <EmptyState icon={<Lock size={26} />} title={t('admin.notAllowed.title')} body={t('admin.notAllowed.body')} />;

  return (
    <>
      <PageHeader title={t('admin.title')} description={t('admin.subtitle')} />
      <Tabs
        label={t('admin.tabs.label')}
        items={[
          { to: 'roles', label: t('admin.tabs.roles') },
          { to: 'users', label: t('admin.tabs.users') },
          { to: 'audit', label: t('admin.tabs.audit') },
          { to: 'cache', label: i18n.dir() === 'rtl' ? 'الكاش' : 'Cache' },
        ]}
      />
      <div className="tab-panel">
        <Outlet />
      </div>
    </>
  );
}
