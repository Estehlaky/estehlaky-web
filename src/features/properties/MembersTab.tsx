import { Pager } from '@/features/updates/Shared';
import { useListPage } from '@/hooks/useListPage';
import { Permissions } from './Permissions';
import { useText } from '../updates/hooks';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Crown, Ellipsis, UserMinus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MemberDto, PropertyRole as Role } from '@/api/types';
import { PropertyRole } from '@/api/types';
import { useUser } from '@/auth/AuthContext';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { useRoleLabels } from '@/hooks/useRoleLabels';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { ASSIGNABLE_ROLES, canRemoveMember, isOwner } from '@/lib/roles';
import { usePropertyContext } from './propertyContext';
import { useChangeRole, useMemberPage, useRemoveMember, useTransferOwnership } from './queries';

export function MembersTab() {
  const { t } = useTranslation();
  const { property } = usePropertyContext();
  const user = useUser();
  const navigate = useNavigate();
  const l = useText();
  const [editing, setEditing] = useState<MemberDto | null>(null);
  const toast = useToast();
  const fmt = useFormat();
  const roleLabels = useRoleLabels();
  const { page, setPage } = useListPage(property.id);
  const members = useMemberPage(property.id, page);
  const changeRole = useChangeRole(property.id);
  const removeMember = useRemoveMember(property.id);
  const transfer = useTransferOwnership(property.id);
  const [removing, setRemoving] = useState<MemberDto | null>(null);
  const [promoting, setPromoting] = useState<MemberDto | null>(null);

  if (members.isPending) return <ListSkeleton rows={4} />;
  if (members.isError)
    return <ErrorState message={errorMessage(members.error, t)} onRetry={() => void members.refetch()} />;

  const iAmOwner = isOwner(property.myRole);

  const closeRemove = () => {
    removeMember.reset();
    setRemoving(null);
  };
  const closePromote = () => {
    transfer.reset();
    setPromoting(null);
  };

  return (
    <div className="stack-lg">
      {editing && <Permissions key={property.id} member={editing} close={() => setEditing(null)} />}
      <ul className="panel panel-flush rows">
        {members.data.items.map((m) => {
          const isSelf = m.userId === user.id;
          const canEditRole = iAmOwner && !isSelf && m.role !== PropertyRole.Owner;
          const items: MenuItem[] = [];
          if (!isSelf) items.push({ label: l('Message privately', 'مراسلة خاصة'), onSelect: () => navigate('/messages?to=' + m.userId) });
          if (
            !isSelf &&
            property.actions?.includes('ManagePermissions') &&
            canRemoveMember(property.myRole, m.role)
          )
            items.push({ label: l('Manage permissions', 'إدارة الصلاحيات'), onSelect: () => setEditing(m) });
          if (canEditRole) {
            items.push({
              label: t('members.makeOwner'),
              icon: <Crown size={16} aria-hidden="true" />,
              onSelect: () => setPromoting(m),
            });
          }
          if (!isSelf && canRemoveMember(property.myRole, m.role)) {
            items.push({
              label: t('members.remove'),
              icon: <UserMinus size={16} aria-hidden="true" />,
              tone: 'danger',
              onSelect: () => setRemoving(m),
            });
          }

          return (
            <li key={m.userId} className="row-item">
              <Avatar name={m.name} />
              <div className="row-main">
                <div className="row">
                  <strong className="truncate">{m.name}</strong>
                  {isSelf && <span className="tag">{t('common.you')}</span>}
                </div>
                <span className="muted">{t('members.joinedOn', { date: fmt.date(m.joinedAt) })}</span>
              </div>
              <div className="row-end">
                {canEditRole ? (
                  <select
                    className="input select select-sm"
                    aria-label={t('members.roleFor', { name: m.name })}
                    value={m.role}
                    disabled={changeRole.isPending}
                    onChange={(e) => {
                      const role = Number(e.target.value) as Role;
                      changeRole.mutate(
                        { userId: m.userId, role },
                        {
                          onSuccess: () =>
                            toast.success(t('members.roleChanged', { name: m.name, role: roleLabels[role] })),
                          onError: (err) => toast.error(errorMessage(err, t)),
                        },
                      );
                    }}
                  >
                    {ASSIGNABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <RoleBadge role={m.role} />
                )}
                {items.length > 0 && (
                  <Menu
                    label={t('members.actionsFor', { name: m.name })}
                    trigger={<Ellipsis size={18} aria-hidden="true" />}
                    triggerClassName="icon-btn"
                    items={items}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Pager page={page} set={setPage} more={members.data.hasMore} />

      <section className="panel">
        <h2>{t('roles.title')}</h2>
        <dl className="role-list">
          {[PropertyRole.Owner, PropertyRole.Manager, PropertyRole.Tenant, PropertyRole.Viewer].map((r) => (
            <div key={r}>
              <dt>
                <RoleBadge role={r} />
              </dt>
              <dd className="muted">
                {r === PropertyRole.Owner
                  ? t('roles.ownerHelp')
                  : r === PropertyRole.Manager
                    ? t('roles.managerHelp')
                    : r === PropertyRole.Tenant
                      ? t('roles.tenantHelp')
                      : t('roles.viewerHelp')}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <ConfirmDialog
        open={removing !== null}
        onClose={closeRemove}
        title={t('members.removeTitle', { name: removing?.name ?? '' })}
        description={t('members.removeBody', { property: property.name })}
        confirmLabel={t('members.remove')}
        tone="danger"
        loading={removeMember.isPending}
        error={removeMember.isError ? errorMessage(removeMember.error, t) : null}
        onConfirm={() => {
          if (!removing) return;
          removeMember.mutate(removing.userId, {
            onSuccess: () => {
              toast.success(t('members.removed', { name: removing.name }));
              closeRemove();
            },
          });
        }}
      />

      <ConfirmDialog
        open={promoting !== null}
        onClose={closePromote}
        title={t('members.transferTitle', { name: promoting?.name ?? '' })}
        description={t('members.transferBody')}
        confirmLabel={t('members.makeOwner')}
        tone="danger"
        loading={transfer.isPending}
        error={transfer.isError ? errorMessage(transfer.error, t) : null}
        onConfirm={() => {
          if (!promoting) return;
          transfer.mutate(promoting.userId, {
            onSuccess: () => {
              toast.success(t('members.transferred', { name: promoting.name }));
              closePromote();
            },
          });
        }}
      />
    </div>
  );
}
