import { useState, type FormEvent } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RoleDto } from '@/api/types';
import { ApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { ROLE_NAME_MAX, ROLE_NAME_MIN, roleNameProblem } from '@/lib/roleName';
import { useCreateRole, useDeleteRole, useRoles } from './queries';
import { RoleMembers } from './RoleMembers';

export function RolesTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const roles = useRoles();
  const del = useDeleteRole();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<RoleDto | null>(null);
  const selected = roles.data?.find((r) => r.id === selectedId) ?? null;

  return (
    <div className="stack-lg">
      <div className="section-head">
        <div>
          <h2>{t('admin.roles.title')}</h2>
          <p className="muted">{t('admin.roles.subtitle')}</p>
        </div>
        <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setCreating(true)}>
          {t('admin.roles.new')}
        </Button>
      </div>

      {roles.isPending ? (
        <ListSkeleton rows={3} />
      ) : roles.isError ? (
        <ErrorState message={errorMessage(roles.error, t)} onRetry={() => void roles.refetch()} />
      ) : (
        <div className="admin-split">
          <ul className="role-list" aria-label={t('admin.roles.title')}>
            {roles.data.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="role-item"
                  aria-current={r.id === selectedId ? 'true' : undefined}
                  onClick={() => setSelectedId(r.id)}
                >
                  <span className="role-item-name">{r.name}</span>
                  <span className="role-item-meta">
                    {r.isBuiltIn && <span className="badge badge-viewer">{t('admin.roles.builtIn')}</span>}
                    <span className="muted">{t('admin.roles.memberCount', { count: r.memberCount })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <RoleMembers key={selected.id} role={selected} onDeleteRole={() => { del.reset(); setDeleting(selected); }} />
          ) : (
            <EmptyState icon={<ShieldCheck size={26} />} title={t('admin.roles.pick.title')} body={t('admin.roles.pick.body')} />
          )}
        </div>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title={t('admin.roles.form.title')} description={t('admin.roles.form.description')}>
        <CreateRoleForm
          onClose={() => setCreating(false)}
          onCreated={(role) => {
            setSelectedId(role.id);
            toast.success(t('admin.roles.form.done'));
          }}
        />
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('admin.roles.delete.title', { name: deleting?.name ?? '' })}
        description={
          deleting && deleting.memberCount > 0
            ? t('admin.roles.delete.withMembers', { count: deleting.memberCount })
            : t('admin.roles.delete.empty')
        }
        confirmLabel={t('admin.roles.delete.confirm')}
        tone="danger"
        // The more people it affects, the more deliberate the confirmation: type the name.
        requireText={deleting && deleting.memberCount > 0 ? deleting.name : undefined}
        loading={del.isPending}
        error={del.error ? errorMessage(del.error, t) : null}
        onConfirm={() => {
          if (!deleting) return;
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t('admin.roles.delete.done'));
              if (selectedId === deleting.id) setSelectedId(null);
              setDeleting(null);
            },
          });
        }}
      />
    </div>
  );
}

function CreateRoleForm({ onClose, onCreated }: { onClose: () => void; onCreated: (role: RoleDto) => void }) {
  const { t } = useTranslation();
  const create = useCreateRole();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = roleNameProblem(name);
    if (problem) {
      setError(
        problem === 'length'
          ? t('admin.roles.form.length', { min: ROLE_NAME_MIN, max: ROLE_NAME_MAX })
          : problem === 'characters'
            ? t('admin.roles.form.characters')
            : t('admin.roles.form.reserved'),
      );
      return;
    }
    setError(null);
    setFormError(null);
    create.mutate(name.trim(), {
      onSuccess: (role) => {
        onCreated(role);
        onClose();
      },
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'Role.NameTaken') setError(errorMessage(err, t));
        else setFormError(errorMessage(err, t));
      },
    });
  };

  return (
    <form className="stack" noValidate onSubmit={submit}>
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={t('admin.roles.form.name')}
        hint={t('admin.roles.form.hint')}
        value={name}
        error={error ?? undefined}
        maxLength={ROLE_NAME_MAX + 10}
        autoComplete="off"
        dir="ltr"
        className="input-ltr"
        onChange={(e) => setName(e.target.value)}
      />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending}>
          {t('admin.roles.form.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
