import { useEntryIntent } from '@/features/dashboard/useEntryIntent';
import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, Ellipsis, Pencil, Plus, Trash2 } from 'lucide-react';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import type { MeterDto, PageParams, RechargeDto } from '@/api/types';
import { useUser } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { TextAreaField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { endOfDayIso, fromLocalInput, startOfDayIso, toLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { parseDecimal } from '@/lib/numbers';
import { useMembers } from '@/features/properties/queries';
import { useAmounts } from './labels';
import { useMeterContext } from './meterContext';
import { useCreateRecharge, useDeleteRecharge, useRecharges, useUpdateRecharge } from './queries';
import { rechargeSchema } from './schemas';

const PAGE_SIZE = 20;

export function RechargesTab() {
  const { meter } = useMeterContext();
  // Recharges only exist for prepaid meters.
  if (meter.billingMode !== 'Prepaid') return <Navigate to="../readings" replace />;
  return <RechargesPanel />;
}

function RechargesPanel() {
  const { t } = useTranslation();
  const { property, meter } = useMeterContext();
  const user = useUser();
  const toast = useToast();
  const fmt = useFormat();
  const amt = useAmounts(meter);
  const canAdd = property.actions?.includes('AddRecord');

  const members = useMembers(property.id);
  const names = useMemo(() => new Map((members.data ?? []).map((m) => [m.userId, m.name] as const)), [members.data]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const rangeInvalid = from !== '' && to !== '' && to < from;
  const params: PageParams = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, from: from ? startOfDayIso(from) : undefined, to: to ? endOfDayIso(to) : undefined }),
    [page, from, to],
  );
  const list = useRecharges(meter.id, params, !rangeInvalid);
  const initialAdd = useEntryIntent('addEntry');
  const [editing, setEditing] = useState<{ entry: RechargeDto | null } | null>(canAdd && initialAdd ? { entry: null } : null);
  const [deleting, setDeleting] = useState<RechargeDto | null>(null);
  const remove = useDeleteRecharge(meter.id);
  const filtered = from !== '' || to !== '';

  const addButton = canAdd && (
    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing({ entry: null })}>
      {t('electricity.recharges.add')}
    </Button>
  );

  return (
    <div className="stack-lg">
      <div className="section-head">
        <div>
          <h2>{t('electricity.recharges.title')}</h2>
          <p className="muted">{t('electricity.recharges.subtitle')}</p>
        </div>
        {addButton}
      </div>

      <div className="filters">
        <TextField label={t('electricity.filters.from')} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <TextField label={t('electricity.filters.to')} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        {filtered && (
          <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); setPage(1); }}>
            {t('electricity.filters.clear')}
          </Button>
        )}
      </div>
      {rangeInvalid && <p className="field-error">{t('validation.dateRange')}</p>}

      {!rangeInvalid && !list.isPlaceholderData && list.data?.totalAmountEgp != null && (
        <p>{t('electricity.recharges.title')} ({list.data.totalCount}) · <strong>{amt.egp(list.data.totalAmountEgp)}</strong></p>
      )}
      {list.isPending ? (
        <ListSkeleton rows={3} />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        filtered ? (
          <div className="panel empty">
            <p className="muted">{t('electricity.filters.none')}</p>
          </div>
        ) : (
          <EmptyState
            icon={<Banknote size={26} />}
            title={t('electricity.recharges.empty.title')}
            body={canAdd ? t('electricity.recharges.empty.body') : t('electricity.recharges.empty.bodyReadOnly')}
            actions={addButton || undefined}
          />
        )
      ) : (
        <>
          <ul className="panel panel-flush rows">
            {list.data.items.map((r) => {
              const items: MenuItem[] = [];
              if ((property.actions?.includes('EditRecord') || (property.editOwnRecord && r.recordedByUserId === user.id))) {
                items.push(
                  { label: t('common.edit'), icon: <Pencil size={16} aria-hidden="true" />, onSelect: () => setEditing({ entry: r }) },
                  { label: t('common.delete'), icon: <Trash2 size={16} aria-hidden="true" />, tone: 'danger', onSelect: () => setDeleting(r) },
                );
              }
              const who = r.recordedByUserId === null ? null : r.recordedByUserId === user.id ? t('common.you') : (names.get(r.recordedByUserId) ?? t('invitations.unknownMember'));
              return (
                <li key={r.id} className="row-item">
                  <div className="row-main">
                    <strong className="num">{amt.egp(r.amount)}</strong>
                    <span className="muted">{fmt.recordTime(r.occurredAt)}</span>
                    {r.note && <span className="entry-note">{r.note}</span>}
                    {who && <span className="muted">{t('electricity.recordedBy', { name: who })}</span>}
                  </div>
                  {items.length > 0 && (
                    <Menu label={t('electricity.entryActions')} trigger={<Ellipsis size={18} aria-hidden="true" />} triggerClassName="icon-btn" items={items} />
                  )}
                </li>
              );
            })}
          </ul>
          <Pagination page={list.data.page} totalPages={list.data.totalPages} onPage={setPage} />
        </>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.entry ? t('electricity.recharges.form.editTitle') : t('electricity.recharges.form.addTitle')}
      >
        {editing && <RechargeForm meter={meter} entry={editing.entry} onClose={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => { remove.reset(); setDeleting(null); }}
        title={t('electricity.recharges.delete.title')}
        description={t('electricity.recharges.delete.body')}
        confirmLabel={t('common.delete')}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t('electricity.recharges.deleted'));
              setDeleting(null);
            },
          });
        }}
      />
    </div>
  );
}

function RechargeForm({ meter, entry, onClose }: { meter: MeterDto; entry: RechargeDto | null; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const idem = useIdempotencyKey();
  const schema = useMemo(() => rechargeSchema(t), [t]);
  type Values = z.infer<typeof schema>;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: entry ? String(entry.amount) : '',
      occurredAt: toLocalInput(entry ? new Date(entry.occurredAt) : new Date(), true),
      note: entry?.note ?? '',
    },
  });
  const create = useCreateRecharge(meter.id);
  const update = useUpdateRecharge(meter.id);

  const submit = (v: Values) => {
    setFormError(null);
    const input = { amount: parseDecimal(v.amount) ?? 0, occurredAt: fromLocalInput(v.occurredAt, entry?.occurredAt), note: v.note.trim() || null };
    const handlers = {
      onSuccess: () => {
        idem.done();
        toast.success(entry ? t('electricity.recharges.updated') : t('electricity.recharges.saved'));
        onClose();
      },
      onError: (err: unknown) => {
        if (!applyServerFieldErrors(err, setError, ['amount', 'occurredAt', 'note'])) setFormError(errorMessage(err, t));
      },
    };
    if (entry) update.mutate({ id: entry.id, input, version: entry.version }, handlers);
    else create.mutate({ input, key: idem.keyFor(input) }, handlers); // same body after a failure reuses the key: money is never counted twice
  };

  return (
    <form className="stack" noValidate onSubmit={handleSubmit(submit)}>
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={t('electricity.recharges.form.amount')}
        hint={t('electricity.recharges.form.creditHint')}
        inputMode="decimal"
        dir="ltr"
        className="input-ltr"
        error={errors.amount?.message}
        {...register('amount')}
      />
      <TextField
        label={t('electricity.recharges.form.occurredAt')}
        type="datetime-local"
        step={1} max={toLocalInput(new Date(), true)}
        error={errors.occurredAt?.message}
        {...register('occurredAt')}
      />
      <TextAreaField label={t('electricity.form.note')} error={errors.note?.message} {...register('note')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending || update.isPending}>
          {entry ? t('common.save') : t('electricity.recharges.form.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
