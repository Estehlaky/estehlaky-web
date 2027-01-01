import { useEntryIntent } from '@/features/dashboard/useEntryIntent';
import { invalidatePlanning } from '@/api/derivedCache';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PagedResult, ReadingDto, RechargeDto } from '@/api/types';
import { volumeApi } from '@/api/volume';
import { useUser } from '@/auth/AuthContext';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { CheckField, TextAreaField, TextField } from '@/components/ui/Fields';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/Pagination';
import { useFormat } from '@/hooks/useFormat';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { endOfDayIso, fromLocalInput, startOfDayIso, toLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { useVolumeMeter } from './volumeContext';
import { volumeKeys } from './volumeKeys';

type Entry = ReadingDto | RechargeDto;
type Kind = 'readings' | 'recharges';
const numberValue = (entry: Entry) => 'value' in entry ? entry.value : entry.amount;
const entryTime = (entry: Entry) => 'observedAt' in entry ? entry.observedAt : entry.occurredAt;

export function VolumeRecords({ kind }: { kind: Kind }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const user = useUser();
  const { utility, meter, property } = useVolumeMeter();
  const client = useQueryClient();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const initialAdd = useEntryIntent('addEntry');
  const [editing, setEditing] = useState<{ entry: Entry | null } | undefined>(property.actions?.includes('AddRecord') && initialAdd ? { entry: null } : undefined);
  const [deleting, setDeleting] = useState<Entry>();
  const recharge = kind === 'recharges';
  const allowed = !recharge || meter.billingMode === 'Prepaid';
  const invalidRange = Boolean(from && to && to < from);
  const amountUnit = t(recharge || meter.unit === 'Egp' ? 'volume.units.Egp' : 'volume.units.CubicMeter');
  const key = [...volumeKeys.meter(utility, meter.id), kind] as const;
  const query = useQuery<PagedResult<Entry> & { totalAmountEgp?: number }>({
    queryKey: [...key, from, to, page],
    queryFn: () => volumeApi[kind](utility, meter.id, { page, pageSize: 20,
      from: from ? startOfDayIso(from) : undefined, to: to ? endOfDayIso(to) : undefined }),
    enabled: allowed && !invalidRange,
  });
  const reload = () => Promise.all([
    invalidatePlanning(client, meter.id),
    client.invalidateQueries({ queryKey: key }),
    client.invalidateQueries({ queryKey: volumeKeys.analytics(utility, meter.id) }),
  ]);
  const remove = useMutation({
    mutationFn: (entry: Entry) => volumeApi.deleteRecord(utility, kind, entry.id),
    onSuccess: () => {
      if (page > 1 && query.data?.items.length === 1) setPage(page - 1);
      void reload();
      setDeleting(undefined);
    },
  });

  if (!allowed) return <Alert>{t('volume.prepaidOnly')}</Alert>;
  const add = t(recharge ? 'volume.addRecharge' : 'volume.addReading');
  const edit = t(recharge ? 'volume.editRecharge' : 'volume.editReading');
  return (
    <div className="stack">
      <div className="section-head">
        <h3>{t(recharge ? 'volume.recharges' : 'volume.readings')}</h3>
        {property.actions?.includes('AddRecord') && <Button icon={<Plus size={16} />} onClick={() => setEditing({ entry: null })}>{add}</Button>}
      </div>
      <div className="filters">
        <TextField type="date" label={t('volume.from')} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <TextField type="date" label={t('volume.to')} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      </div>
      {recharge && !invalidRange && query.data?.totalAmountEgp != null && (
        <p>{t('volume.recharges')} ({query.data.totalCount}) · <strong>{fmt.number(query.data.totalAmountEgp)} {amountUnit}</strong></p>
      )}
      {invalidRange ? <Alert>{t('volume.invalidRange')}</Alert> : query.isPending ? <ListSkeleton rows={3} /> : query.isError ? (
        <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon={<ClipboardList size={24} />} title={t('volume.noRecords')} body={t('volume.noRecordsBody')} />
      ) : (
        <ul className="panel panel-flush rows">
          {query.data.items.map((entry) => (
            <li key={entry.id} className="row-item">
              <div className="row-main">
                <strong>{fmt.number(numberValue(entry))} {amountUnit}
                  {'secondaryValue' in entry && entry.secondaryValue !== null && ` · ${fmt.number(entry.secondaryValue)} ${t('volume.units.Egp')}`}
                </strong>
                <span>{fmt.recordTime(entryTime(entry))}</span>
                {entry.note && <span dir="auto">{entry.note}</span>}
                {'isMeterReset' in entry && entry.isMeterReset && <span className="muted">{t('volume.resetReading')}</span>}
              </div>
              {(property.actions?.includes('EditRecord') || (property.editOwnRecord && entry.recordedByUserId === user.id)) && (
                <div className="row">
                  <IconButton label={edit} onClick={() => setEditing({ entry })}><Pencil size={16} /></IconButton>
                  <IconButton label={t('common.delete')} onClick={() => { remove.reset(); setDeleting(entry); }}><Trash2 size={16} /></IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {!invalidRange && query.data && <Pagination page={page} totalPages={query.data.totalPages} onPage={setPage} />}
      <Dialog open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing?.entry ? edit : add}>
        {editing && <RecordForm kind={kind} entry={editing.entry} onClose={() => setEditing(undefined)} onSaved={() => {
          if (!editing.entry) setPage(1);
          void reload();
          setEditing(undefined);
        }} />}
      </Dialog>
      <ConfirmDialog
        open={deleting !== undefined} onClose={() => setDeleting(undefined)} title={t('volume.deleteRecord')} description={t('volume.deleteRecordDescription')}
        tone="danger"
        loading={remove.isPending}
        error={remove.isError ? errorMessage(remove.error, t) : null}
        confirmLabel={t('common.delete')}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  );
}

function RecordForm({ kind, entry, onClose, onSaved }: { kind: Kind; entry: Entry | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { utility, meter } = useVolumeMeter();
  const idem = useIdempotencyKey();
  const [problem, setProblem] = useState<string>();
  const recharge = kind === 'recharges';
  const dual = !recharge && meter.unit === 'CubicMeterAndEgp';
  const money = recharge || meter.unit === 'Egp';
  const readingEntry = entry && 'observedAt' in entry ? entry : null;
  const originalTime = entry ? entryTime(entry) : undefined;
  const originalDate = originalTime ? new Date(originalTime) : undefined;
  const localTime = originalDate ? toLocalInput(originalDate, true) : undefined;
  const save = useMutation({
    mutationFn: async ({ value, secondary, time, reset, note }: { value: number; secondary: number | null; time: string; reset: boolean; note: string | null }) => {
      if (recharge) {
        const input = { amount: value, occurredAt: time, note };
        if (entry) await volumeApi.updateRecharge(utility, entry.id, { ...input, version: entry.version });
        else await volumeApi.createRecharge(utility, meter.id, input, idem.keyFor(input));
      } else {
        const input = { value, secondaryValue: secondary, observedAt: time, isMeterReset: reset, note };
        if (entry) await volumeApi.updateReading(utility, entry.id, { ...input, version: entry.version });
        else await volumeApi.createReading(utility, meter.id, input, idem.keyFor(input));
      }
    },
    onSuccess: () => { idem.done(); onSaved(); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const fields = new FormData(event.currentTarget);
    const raw = String(fields.get('value') ?? '');
    const rawSecondary = String(fields.get('secondary') ?? '');
    const value = parseDecimal(raw);
    const secondary = dual ? parseDecimal(rawSecondary) : null;
    if (value === null || !Number.isFinite(value) || !isDecimal(raw) || (recharge && value <= 0) ||
        (dual && (secondary === null || !Number.isFinite(secondary) || !isDecimal(rawSecondary)))) {
      setProblem(t(recharge ? 'volume.positiveAmount' : 'volume.validReading'));
      return;
    }
    setProblem(undefined);
    const time = String(fields.get('time'));
    save.mutate({ value, secondary, time: fromLocalInput(time, originalTime), reset: fields.has('reset'),
      note: String(fields.get('note') ?? '').trim() || null });
  }

  return (
    <form className="stack" onSubmit={submit}>
      {problem && <Alert>{problem}</Alert>}
      {save.isError && <Alert>{errorMessage(save.error, t)}</Alert>}
      <TextField name="value" label={t(recharge ? 'electricity.recharges.form.amount' : money ? 'volume.balanceEgp' : 'volume.readingM3')}
        hint={recharge ? t('electricity.recharges.form.creditHint') : meter.billingMode === 'Prepaid' ? t('electricity.readings.form.valueHintPrepaid') : undefined}
        defaultValue={entry ? numberValue(entry) : ''} inputMode="decimal" required />
      {dual && <TextField name="secondary" label={t('volume.balanceEgp')} defaultValue={readingEntry?.secondaryValue ?? ''} inputMode="decimal" required />}
      <TextField name="time" label={t(recharge ? 'volume.occurredAt' : 'volume.observedAt')} type="datetime-local" step={1}
        defaultValue={localTime ?? toLocalInput(new Date(), true)} required />
      {!recharge && meter.billingMode === 'Postpaid' && (
        <CheckField name="reset" label={t('volume.resetReading')} defaultChecked={readingEntry?.isMeterReset ?? false} />
      )}
      <TextAreaField name="note" label={t('volume.recordNote')} defaultValue={entry?.note ?? ''} maxLength={500} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
      </DialogActions>
    </form>
  );
}
