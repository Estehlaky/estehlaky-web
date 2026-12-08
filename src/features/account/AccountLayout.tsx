import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AccountLayout() {
  const { t } = useTranslation();
  useDocumentTitle(t('nav.account'));
  return (
    <>
      <PageHeader title={t('nav.account')} description={t('account.subtitle')} />
      <Tabs
        label={t('account.tabs.label')}
        items={[
          { to: 'profile', label: t('account.tabs.profile') },
          { to: 'security', label: t('account.tabs.security') },
          { to: 'devices', label: t('account.tabs.devices') },
        ]}
      />
      <div className="tab-panel">
        <Outlet />
      </div>
    </>
  );
}
