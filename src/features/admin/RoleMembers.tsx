import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RoleDto, RoleMemberDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Alert, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { useAddRoleMember, useRemoveRoleMember, useRoleMembers } from './queries';
import { UserPicker } from './UserPicker';

/** Who holds one role, with adding and removing. Mount it with key={role.id} so the page resets for each role. */
export function RoleMembers({ role, onDeleteRole }: { role: RoleDto; onDeleteRole: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const members = useRoleMembers(role.id, page);
  const add = useAddRoleMember();
  const remove = useRemoveRoleMember();
  const [removing, setRemoving] = useState<RoleMemberDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="panel stack">
      <div className="section-head">
        <div>
          <h2>{role.name}</h2>
          {role.isBuiltIn && <span className="badge badge-viewer">{t('admin.roles.builtIn')}</span>}
        </div>
        {!role.isBuiltIn && (
          <Button variant="secondary" icon={<Trash2 size={16} aria-hidden="true" />} onClick={onDeleteRole}>
            {t('admin.roles.delete.action')}
          </Button>
        )}
      </div>
      {role.isBuiltIn && <p className="muted">{t('admin.roles.delete.builtInNote')}</p>}

      {role.name.toLowerCase() === 'notificationsender' && <Alert tone="info">{t('nav.senderInfo')}</Alert>}
      {error && <Alert>{error}</Alert>}

      <UserPicker
        roleName={role.name}
        busyUserId={add.isPending ? add.variables?.userId : null}
        onPick={(user) => {
          setError(null);
          add.mutate(
            { roleId: role.id, userId: user.id },
            {
              onSuccess: () => toast.success(t('admin.roles.members.added')),
              onError: (err) => setError(errorMessage(err, t)),
            },
          );
        }}
      />

      <h3>{t('admin.roles.members.title')}</h3>
      {members.isPending ? (
        <ListSkeleton rows={2} />
      ) : members.isError ? (
        <ErrorState message={errorMessage(members.error, t)} onRetry={() => void members.refetch()} />
      ) : members.data.items.length === 0 ? (
        <p className="muted">{t('admin.roles.members.empty')}</p>
      ) : (
        <>
          <ul className="picker-list">
            {members.data.items.map((m) => (
              <li key={m.userId} className="person-row">
                <div>
                  <strong>{m.fullName || m.email}</strong>
                  {m.fullName && <div className="muted">{m.email}</div>}
                </div>
                <Button variant="secondary" size="sm" onClick={() => { setError(null); setRemoving(m); }}>
                  {t('admin.roles.members.remove')}
                </Button>
              </li>
            ))}
          </ul>
          <Pagination page={members.data.page} totalPages={members.data.totalPages} onPage={setPage} />
        </>
      )}

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t('admin.roles.members.removeTitle', { name: removing?.fullName || removing?.email || '' })}
        description={t('admin.roles.members.removeBody', { name: removing?.fullName || removing?.email || '', role: role.name })}
        confirmLabel={t('admin.roles.members.removeConfirm')}
        tone="danger"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error, t) : null}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(
            { roleId: role.id, userId: removing.userId },
            {
              onSuccess: () => {
                toast.success(t('admin.roles.members.removed'));
                setRemoving(null);
              },
            },
          );
        }}
      />
    </section>
  );
}
