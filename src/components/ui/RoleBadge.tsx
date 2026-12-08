import { useTranslation } from 'react-i18next';
import { PropertyRole } from '@/api/types';

const cls: Record<PropertyRole, string> = {
  [PropertyRole.Owner]: 'badge-owner',
  [PropertyRole.Manager]: 'badge-manager',
  [PropertyRole.Tenant]: 'badge-tenant',
  [PropertyRole.Viewer]: 'badge-viewer',
};

export function useRoleLabels(): Record<PropertyRole, string> {
  const { t } = useTranslation();
  return {
    [PropertyRole.Owner]: t('roles.owner'),
    [PropertyRole.Manager]: t('roles.manager'),
    [PropertyRole.Tenant]: t('roles.tenant'),
    [PropertyRole.Viewer]: t('roles.viewer'),
  };
}

export function RoleBadge({ role }: { role: PropertyRole }) {
  const labels = useRoleLabels();
  return <span className={`badge ${cls[role]}`}>{labels[role]}</span>;
}
