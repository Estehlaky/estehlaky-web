import { useRoleLabels } from '@/hooks/useRoleLabels';
import { PropertyRole } from '@/api/types';

const cls: Record<PropertyRole, string> = {
  [PropertyRole.Owner]: 'badge-owner',
  [PropertyRole.Manager]: 'badge-manager',
  [PropertyRole.Tenant]: 'badge-tenant',
  [PropertyRole.Viewer]: 'badge-viewer',
};

export function RoleBadge({ role }: { role: PropertyRole }) {
  const labels = useRoleLabels();
  return <span className={`badge ${cls[role]}`}>{labels[role]}</span>;
}
