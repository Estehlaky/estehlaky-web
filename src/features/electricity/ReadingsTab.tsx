import { useEntryIntent } from '@/features/dashboard/useEntryIntent';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ellipsis, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import type { MeterDto, PageParams, ReadingDto } from '@/api/types';
import { useUser } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { CheckField, TextAreaField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { LineChart } from '@/components/ui/LineChart';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { Pagination } from '@/components/ui/Pagination';
import { Stat } from '@/components/ui/Stat';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { endOfDayIso, fromLocalInput, startOfDayIso, startOfMonthIso, toLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { applyServerFieldErrors } from '@/lib/formErrors';
import { parseDecimal } from '@/lib/numbers';
import { useMembers } from '@/features/properties/queries';
import { useAmounts } from './labels';
import { useMeterContext } from './meterContext';
import {
  useCreateReading, useDeleteReading, useMonthRecharges, useReadings, useRecentReadings, useUpdateReading,
} from './queries';
import { readingSchema } from './schemas';

const PAGE_SIZE = 20;

export function ReadingsTab() {
  const { t } = useTranslation();
  const { property, meter } = useMeterContext();
  const user = useUser();
  const toast = useToast();
  const fmt = useFormat();
  const amt = useAmounts(meter);
  const canAdd = property.actions?.includes('AddRecord');

  const recent = useRecentReadings(meter.id);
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
  const list = useReadings(meter.id, params, !rangeInvalid);

  const initialAdd = useEntryIntent('addEntry');
  const [editing, setEditing] = useState<{ entry: ReadingDto | null } | null>(canAdd && initialAdd ? { entry: null } : null);
  const [deleting, setDeleting] = useState<ReadingDto | null>(null);
  const remove = useDeleteReading(meter.id);

  if (recent.isPending) return <ListSkeleton rows={3} />;
  if (recent.isError) return <ErrorState message={errorMessage(recent.error, t)} onRetry={() => void recent.refetch()} />;

  const addButton = canAdd && (
    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing({ entry: null })}>
      {t('electricity.readings.add')}
    </Button>
  );

  if (recent.data.items.length === 0) {
    return (
      <>
        <EmptyState
          icon={<Zap size={26} />}
          title={t('electricity.readings.empty.title')}
          body={canAdd ? t('electricity.readings.empty.body') : t('electricity.readings.empty.bodyReadOnly')}
          actions={addButton || undefined}
        />
        <Dialog open={editing !== null} onClose={() => setEditing(null)} title={t('electricity.readings.form.addTitle')}>
          {editing && <ReadingForm meter={meter} entry={editing.entry} onClose={() => setEditing(null)} />}
        </Dialog>
      </>
    );
  }

  const chartPoints = recent.data.items.map((r) => ({ t: new Date(r.observedAt).getTime(), y: r.value }));
  const first = recent.data.items[recent.data.items.length - 1];
  const last = recent.data.items[0];

  return (
    <div className="stack-lg">
      <Summary meter={meter} readings={recent.data.items} />

      {recent.data.items.length > 1 && (
        <section className="panel">
          <div className="section-head">
            <h2>{t('electricity.readings.chartTitle')}</h2>
            <span className="muted">{t('electricity.readings.chartUnit', { unit: amt.unitLabel })}</span>
          </div>
          <div className="chart-scroll">
          <LineChart
            points={chartPoints}
            formatY={(n) => fmt.number(n)}
            xLabels={[fmt.date(first.observedAt), fmt.date(last.observedAt)]}
            label={t('electricity.readings.chartLabel', { from: fmt.date(first.observedAt), to: fmt.date(last.observedAt) })}
          />
          </div>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>{t('electricity.readings.title')}</h2>
          {addButton}
        </div>

        <div className="filters">
          <TextField label={t('electricity.filters.from')} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <TextField label={t('electricity.filters.to')} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          {(from || to) && (
            <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); setPage(1); }}>
              {t('electricity.filters.clear')}
            </Button>
          )}
        </div>
        {rangeInvalid && <p className="field-error">{t('validation.dateRange')}</p>}

        {list.isPending ? (
          <ListSkeleton rows={3} />
        ) : list.isError ? (
          <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
        ) : list.data.items.length === 0 ? (
          <div className="panel empty">
            <p className="muted">{t('electricity.filters.none')}</p>
          </div>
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
                      <div className="row">
                        <strong className="num">{amt.primary(r.value)}</strong>
                        {r.secondaryValue !== null && <span className="muted num">{amt.egp(r.secondaryValue)}</span>}
                        {r.isMeterReset && <span className="badge badge-warning">{t('electricity.readings.resetBadge')}</span>}
                      </div>
                      <span className="muted">{fmt.recordTime(r.observedAt)}</span>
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
      </section>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.entry ? t('electricity.readings.form.editTitle') : t('electricity.readings.form.addTitle')}
      >
        {editing && <ReadingForm meter={meter} entry={editing.entry} onClose={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => { remove.reset(); setDeleting(null); }}
        title={t('electricity.readings.delete.title')}
        description={t('electricity.readings.delete.body')}
        confirmLabel={t('common.delete')}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t('electricity.readings.deleted'));
              setDeleting(null);
            },
          });
        }}
      />
    </div>
  );
}

function Summary({ meter, readings }: { meter: MeterDto; readings: ReadingDto[] }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const amt = useAmounts(meter);
  const prepaid = meter.billingMode === 'Prepaid';
  const latest = readings[0];
  const previous = readings[1];
  const month = useMonthRecharges(meter.id, startOfMonthIso(), prepaid);

  if (prepaid) {
    const recharged = month.data?.totalAmountEgp;
    return (
      <div className="stats">
        <Stat label={t('electricity.summary.latestBalance')} value={amt.primary(latest.value)} hint={fmt.recordTime(latest.observedAt)} />
        {meter.unit === 'KiloWattHourAndEgp' && latest.secondaryValue !== null && (
          <Stat label={t('electricity.summary.egpBalance')} value={amt.egp(latest.secondaryValue)} hint={fmt.recordTime(latest.observedAt)} />
        )}
        <Stat
          label={t('electricity.summary.rechargedMonth')}
          value={month.isPending ? '…' : recharged == null ? '—' : amt.egp(recharged)}
        />
      </div>
    );
  }

  const usable = previous && !latest.isMeterReset && latest.value >= previous.value;
  return (
    <div className="stats">
      <Stat label={t('electricity.summary.latestIndex')} value={amt.kwh(latest.value)} hint={fmt.recordTime(latest.observedAt)} />
      <Stat
        label={t('electricity.summary.usedSince')}
        value={usable ? amt.kwh(latest.value - previous.value) : '-'}
        hint={
          usable
            ? t('electricity.summary.between', { from: fmt.date(previous.observedAt), to: fmt.date(latest.observedAt) })
            : latest.isMeterReset
              ? t('electricity.summary.wasReset')
              : t('electricity.summary.needTwo')
        }
      />
    </div>
  );
}

function ReadingForm({ meter, entry, onClose }: { meter: MeterDto; entry: ReadingDto | null; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const idem = useIdempotencyKey();
  const schema = useMemo(() => readingSchema(t, meter), [t, meter]);
  type Values = z.infer<typeof schema>;
  const prepaid = meter.billingMode === 'Prepaid';
  const dual = meter.unit === 'KiloWattHourAndEgp';
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      value: entry ? String(entry.value) : '',
      secondaryValue: entry?.secondaryValue != null ? String(entry.secondaryValue) : '',
      observedAt: toLocalInput(entry ? new Date(entry.observedAt) : new Date(), true),
      isMeterReset: entry?.isMeterReset ?? false,
      note: entry?.note ?? '',
    },
  });
  const create = useCreateReading(meter.id);
  const update = useUpdateReading(meter.id);

  const submit = (v: Values) => {
    setFormError(null);
    const input = {
      value: parseDecimal(v.value) ?? 0,
      secondaryValue: dual ? parseDecimal(v.secondaryValue) : null,
      observedAt: fromLocalInput(v.observedAt, entry?.observedAt),
      isMeterReset: !prepaid && v.isMeterReset,
      note: v.note.trim() || null,
    };
    const handlers = {
      onSuccess: () => {
        idem.done();
        toast.success(entry ? t('electricity.readings.updated') : t('electricity.readings.saved'));
        onClose();
      },
      onError: (err: unknown) => {
        if (!applyServerFieldErrors(err, setError, ['value', 'secondaryValue', 'observedAt', 'note'])) setFormError(errorMessage(err, t));
      },
    };
    if (entry) update.mutate({ id: entry.id, input, version: entry.version }, handlers);
    else create.mutate({ input, key: idem.keyFor(input) }, handlers);
  };

  return (
    <form className="stack" noValidate onSubmit={handleSubmit(submit)}>
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={meter.unit === 'Egp' ? t('electricity.readings.form.valueEgp') : t('electricity.readings.form.value')}
        hint={prepaid ? t('electricity.readings.form.valueHintPrepaid') : t('electricity.readings.form.valueHintPostpaid')}
        inputMode="decimal"
        dir="ltr"
        className="input-ltr"
        error={errors.value?.message}
        {...register('value')}
      />
      {dual && (
        <TextField
          label={t('electricity.readings.form.secondary')}
          inputMode="decimal"
          dir="ltr"
          className="input-ltr"
          error={errors.secondaryValue?.message}
          {...register('secondaryValue')}
        />
      )}
      <TextField
        label={t('electricity.readings.form.observedAt')}
        type="datetime-local"
        step={1} max={toLocalInput(new Date(), true)}
        error={errors.observedAt?.message}
        {...register('observedAt')}
      />
      {!prepaid && <CheckField label={t('electricity.readings.form.reset')} {...register('isMeterReset')} />}
      <TextAreaField label={t('electricity.form.note')} error={errors.note?.message} {...register('note')} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={create.isPending || update.isPending}>
          {entry ? t('common.save') : t('electricity.readings.form.submit')}
        </Button>
      </DialogActions>
    </form>
  );
}
