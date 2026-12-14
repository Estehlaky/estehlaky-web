import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';
import type { AdminUserDto, RoleDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField } from '@/components/ui/Fields';
import { Alert, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { useAddRoleMember, useRemoveRoleMember, useRoles } from './queries';

/**
 * Everything about one person's roles in one place: the roles they hold (each can be taken away) and a way to give another.
 * The dialog opens for `user` and closes when it is null. Pass the user from the live list so it refreshes after each change.
 */
export function UserRolesDialog({ user, onClose }: { user: AdminUserDto | null; onClose: () => void }) {
  const { t } = useTranslation();
  const name = user ? user.fullName || user.email : '';
  return (
    <Dialog open={user !== null} onClose={onClose} title={t('admin.users.manage.title', { name })} description={t('admin.users.manage.description')}>
      {user && <UserRolesBody user={user} onClose={onClose} />}
    </Dialog>
  );
}

function UserRolesBody({ user, onClose }: { user: AdminUserDto; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user: me } = useAuth();
  const roles = useRoles();
  const add = useAddRoleMember();
  const remove = useRemoveRoleMember();
  const [choice, setChoice] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byName = (roleName: string): RoleDto | undefined =>
    roles.data?.find((r) => r.name.toLowerCase() === roleName.toLowerCase());
  const held = new Set(user.roles.map((r) => r.toLowerCase()));
  const available = (roles.data ?? []).filter((r) => !held.has(r.name.toLowerCase()));
  const isMe = me?.id === user.id;

  const giveRole = () => {
    if (!choice) return;
    setError(null);
    add.mutate(
      { roleId: choice, userId: user.id },
      {
        onSuccess: () => {
          setChoice('');
          toast.success(t('admin.roles.members.added'));
        },
        onError: (err) => setError(errorMessage(err, t)),
      },
    );
  };

  const takeAway = (role: RoleDto) => {
    setError(null);
    remove.mutate(
      { roleId: role.id, userId: user.id },
      {
        onSuccess: () => {
          setConfirming(null);
          toast.success(t('admin.roles.members.removed'));
        },
        onError: (err) => {
          setConfirming(null);
          setError(errorMessage(err, t));
        },
      },
    );
  };

  if (roles.isPending) return <ListSkeleton rows={2} />;
  if (roles.isError) return <ErrorState message={errorMessage(roles.error, t)} onRetry={() => void roles.refetch()} />;

  return (
    <div className="stack">
      {error && <Alert>{error}</Alert>}

      <h3>{t('admin.users.manage.current')}</h3>
      {user.roles.length === 0 ? (
        <p className="muted">{t('admin.users.manage.none')}</p>
      ) : (
        <ul className="picker-list">
          {user.roles.map((roleName) => {
            const role = byName(roleName);
            const sure = confirming === roleName;
            return (
              <li key={roleName} className="person-row">
                <div>
                  <span className="chip">{roleName}</span>
                  {sure && isMe && roleName.toLowerCase() === 'admin' && (
                    <p className="field-error">{t('admin.users.manage.selfAdminWarning')}</p>
                  )}
                </div>
                {sure ? (
                  <span className="row">
                    <Button variant="danger" size="sm" loading={remove.isPending} disabled={!role} onClick={() => role && takeAway(role)}>
                      {t('admin.users.manage.confirm')}
                    </Button>
                    <Button variant="secondary" size="sm" disabled={remove.isPending} onClick={() => setConfirming(null)}>
                      {t('common.cancel')}
                    </Button>
                  </span>
                ) : (
                  <Button variant="secondary" size="sm" disabled={!role} onClick={() => { setError(null); setConfirming(roleName); }}>
                    {t('admin.roles.members.remove')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <h3>{t('admin.users.manage.addTitle')}</h3>
      {available.length === 0 ? (
        <p className="muted">{t('admin.users.manage.noneToAdd')}</p>
      ) : (
        <div className="filters">
          <SelectField label={t('admin.users.manage.addLabel')} value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">{t('admin.users.manage.choose')}</option>
            {available.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </SelectField>
          <Button disabled={!choice} loading={add.isPending} onClick={giveRole}>
            {t('admin.picker.give')}
          </Button>
        </div>
      )}

      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      </DialogActions>
    </div>
  );
}
