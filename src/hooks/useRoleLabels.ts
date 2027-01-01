import { useTranslation } from 'react-i18next';
import { PropertyRole } from '@/api/types';

export function useRoleLabels(): Record<PropertyRole, string> {
  const { t } = useTranslation();
  return {
    [PropertyRole.Owner]: t('roles.owner'),
    [PropertyRole.Manager]: t('roles.manager'),
    [PropertyRole.Tenant]: t('roles.tenant'),
    [PropertyRole.Viewer]: t('roles.viewer'),
  };
}
