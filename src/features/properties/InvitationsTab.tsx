import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { InvitationCreatedDto, PropertyDto, PropertyRole as Role } from '@/api/types';
import { PropertyRole } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { SelectField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { useRoleLabels } from '@/hooks/useRoleLabels';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { invitableRoles } from '@/lib/roles';
import { usePropertyContext } from './propertyContext';
import { useCancelInvitation, useCreateInvitation, useInvitations, useMembers } from './queries';

export function InvitationsTab() {
  const { property } = usePropertyContext();
  if (!property.actions?.includes('InviteTenantOrViewer')) return <Navigate to="../members" replace />;
  return <InvitationsPanel property={property} />;
}

function InvitationsPanel({ property }: { property: PropertyDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const fmt = useFormat();
  const roleLabels = useRoleLabels();
  const roles = invitableRoles(property.myRole === PropertyRole.Owner ? PropertyRole.Owner : PropertyRole.Manager);
  const [role, setRole] = useState<Role>(PropertyRole.Tenant);
  const [created, setCreated] = useState<InvitationCreatedDto | null>(null);

  const invitations = useInvitations(property.id, true);
  const members = useMembers(property.id);
  const create = useCreateInvitation(property.id);
  const cancel = useCancelInvitation(property.id);

  const names = useMemo(() => new Map((members.data ?? []).map((m) => [m.userId, m.name] as const)), [members.data]);

  return (
    <div className="stack-lg">
      <section className="panel">
        <h2>{t('invitations.createTitle')}</h2>
        <p className="muted">{t('invitations.createBody')}</p>
        <form
          className="invite-form"
          onSubmit={(e) => {
            e.preventDefault();
            const recipientId = String(new FormData(e.currentTarget).get('recipientId') ?? '').trim() || undefined;
            create.mutate({role, recipientId}, {
              onSuccess: setCreated,
              onError: (err) => toast.error(errorMessage(err, t)),
            });
          }}
        >
          <SelectField label={t('invitations.role')} value={role} onChange={(e) => setRole(Number(e.target.value) as Role)}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </SelectField>
          <TextField name="recipientId" label={t('invitations.recipient')} dir="ltr" pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"/>
          <Button type="submit" icon={<Ticket size={16} aria-hidden="true" />} loading={create.isPending}>
            {t('invitations.create')}
          </Button>
        </form>
      </section>

      <section>
        <h2 className="section-title">{t('invitations.pending')}</h2>
        {invitations.isPending ? (
          <ListSkeleton rows={2} />
        ) : invitations.isError ? (
          <ErrorState message={errorMessage(invitations.error, t)} onRetry={() => void invitations.refetch()} />
        ) : invitations.data.length === 0 ? (
          <EmptyState icon={<Ticket size={24} />} title={t('invitations.empty.title')} body={t('invitations.empty.body')} />
        ) : (
          <ul className="panel panel-flush rows">
            {invitations.data.map((inv) => (
              <li key={inv.id} className="row-item">
                <RoleBadge role={inv.role} />
                <div className="row-main">
                  <span>{t('invitations.expiresOn', { date: fmt.date(inv.expiresAt) })}</span>
                  <span className="muted">
                    {t('invitations.createdBy', { name: names.get(inv.invitedByUserId) ?? t('invitations.unknownMember'), date: fmt.date(inv.createdAt) })}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={cancel.isPending}
                  onClick={() =>
                    cancel.mutate(inv.id, {
                      onSuccess: () => toast.success(t('invitations.cancelled')),
                      onError: (err) => toast.error(errorMessage(err, t)),
                    })
                  }
                >
                  {t('invitations.cancel')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={created !== null}
        onClose={() => setCreated(null)}
        title={t('invitations.codeTitle')}
        description={created ? t('invitations.codeBody', { role: roleLabels[created.role], date: fmt.date(created.expiresAt) }) : undefined}
      >
        {created && (
          <>
            <div className="code-box" dir="ltr">
              {created.code}
            </div>
            <Alert tone="warning">{t('invitations.codeOnce')}</Alert>
            <DialogActions>
              <CopyButton value={created.code} />
              <Button onClick={() => setCreated(null)}>{t('common.done')}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}
