import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BillingMode, MeterCategory, TariffTierDto } from '@/api/types';
import type { VolumeUtility } from '@/api/volume';
import { Button, IconButton } from '@/components/ui/Button';
import { DialogActions } from '@/components/ui/Dialog';
import { CheckField, SelectField, TextAreaField, TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { fromLocalInput, toLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { useLabels } from '@/features/electricity/labels';
import { useCreateTariff } from './queries';

interface TierRow { upTo: string; price: string; fee: string }
type Method = 'progressive' | 'repricing';
const MAX_TIERS = 20;
const emptyTier = (): TierRow => ({ upTo: '', price: '', fee: '0' });

export function TariffForm({ onClose, utility }: { onClose: () => void; utility?: VolumeUtility }) {
  const { t } = useTranslation();
  const toast = useToast();
  const labels = useLabels();
  const idem = useIdempotencyKey();
  const create = useCreateTariff(utility);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MeterCategory>('Household');
  const [billing, setBilling] = useState<BillingMode>('Prepaid');
  const [effectiveFrom, setEffectiveFrom] = useState(toLocalInput(new Date()));
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<Method>('progressive');
  const [tiers, setTiers] = useState<TierRow[]>([emptyTier()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const patch = (i: number, p: Partial<TierRow>) => setTiers((rows) => rows.map((r, k) => (k === i ? { ...r, ...p } : r)));
  /** A tier starts where the previous one ends, so the start is derived, never typed. */
  const fromOf = (i: number) => (i === 0 ? 0 : (parseDecimal(tiers[i - 1].upTo) ?? 0));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!effectiveFrom) errs.effectiveFrom = t('validation.required');
    if (utility && !name.trim()) errs.name = t('validation.required');
    if (note.length > (utility ? 1000 : 500)) errs.note = t(utility ? 'volume.noteMax' : 'validation.noteMax');
    const built: TariffTierDto[] = [];
    tiers.forEach((row, i) => {
      const last = i === tiers.length - 1;
      const from = fromOf(i);
      const upTo = last ? null : parseDecimal(row.upTo);
      const price = parseDecimal(row.price);
      const fee = parseDecimal(row.fee);
      if (!last && (!isDecimal(row.upTo, 3) || upTo === null || upTo <= from)) errs[`upTo${i}`] = t('validation.tierEnd');
      if (!isDecimal(row.price, 4) || price === null) errs[`price${i}`] = t('validation.priceDecimal');
      if (!isDecimal(row.fee, 2) || fee === null) errs[`fee${i}`] = t('validation.priceDecimal');
      built.push({ order: i + 1, fromKwh: from, upToKwh: upTo, pricePerKwh: price ?? 0, serviceFee: fee ?? 0, pricedFromKwh: method === 'progressive' ? from : 0 });
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setFormError(null);
    const input = { category, billingMode: billing, effectiveFrom: fromLocalInput(effectiveFrom), isVerified: verified, note: note.trim() || null, tiers: built };
    // Same body after a failure reuses the key, so a retry can never create the version twice.
    create.mutate(
      { input, name: name.trim(), key: idem.keyFor(utility ? { input, name: name.trim() } : input) },
      {
        onSuccess: () => {
          idem.done();
          toast.success(t('tariffs.form.done'));
          onClose();
        },
        onError: (err) => setFormError(errorMessage(err, t)),
      },
    );
  };

  return (
    <form className="stack" noValidate onSubmit={submit}>
      {formError && <Alert>{formError}</Alert>}
      {utility && <TextField label={t('volume.tariffName')} value={name} maxLength={150} error={errors.name} onChange={(e) => setName(e.target.value)} />}
      <div className="filters">
        <SelectField label={t('tariffs.category')} value={category} onChange={(e) => setCategory(e.target.value as MeterCategory)}>
          {(['Household', 'Commercial', 'CodeMeter'] as const).map((c) => <option key={c} value={c}>{labels.category[c]}</option>)}
        </SelectField>
        <SelectField label={t('tariffs.billing')} value={billing} onChange={(e) => setBilling(e.target.value as BillingMode)}>
          {(['Prepaid', 'Postpaid'] as const).map((b) => <option key={b} value={b}>{labels.billing[b]}</option>)}
        </SelectField>
      </div>
      <TextField label={t('tariffs.form.effectiveFrom')} hint={t('tariffs.form.effectiveHint')} type="datetime-local" value={effectiveFrom} error={errors.effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
      <SelectField label={t('tariffs.form.method')} value={method} onChange={(e) => setMethod(e.target.value as Method)}>
        <option value="progressive">{t(utility ? 'volume.progressive' : 'tariffs.form.progressive')}</option>
        <option value="repricing">{t(utility ? 'volume.repricing' : 'tariffs.form.repricing')}</option>
      </SelectField>

      <fieldset className="stack">
        <legend>{t('tariffs.form.tiersTitle')}</legend>
        {tiers.map((row, i) => {
          const last = i === tiers.length - 1;
          return (
            <div key={i} className="tier-row">
              <TextField label={t(utility ? 'volume.tierFrom' : 'tariffs.form.from')} value={String(fromOf(i))} readOnly dir="ltr" className="input-ltr" />
              <TextField
                label={t(utility ? 'volume.tierUpTo' : 'tariffs.form.upTo')}
                value={last ? '' : row.upTo}
                placeholder={last ? t('tariffs.form.openEnd') : undefined}
                disabled={last}
                inputMode="decimal"
                dir="ltr"
                className="input-ltr"
                error={errors[`upTo${i}`]}
                onChange={(e) => patch(i, { upTo: e.target.value })}
              />
              <TextField label={t(utility ? 'volume.rate' : 'tariffs.form.price')} value={row.price} inputMode="decimal" dir="ltr" className="input-ltr" error={errors[`price${i}`]} onChange={(e) => patch(i, { price: e.target.value })} />
              <TextField label={t('tariffs.form.fee')} value={row.fee} inputMode="decimal" dir="ltr" className="input-ltr" error={errors[`fee${i}`]} onChange={(e) => patch(i, { fee: e.target.value })} />
              {tiers.length > 1 && (
                <IconButton label={t('tariffs.form.removeTier', { n: i + 1 })} onClick={() => setTiers((rows) => rows.filter((_, k) => k !== i))}>
                  <Trash2 size={16} aria-hidden="true" />
                </IconButton>
              )}
            </div>
          );
        })}
        {tiers.length < MAX_TIERS && (
          <div>
            <Button variant="secondary" size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setTiers((rows) => [...rows, emptyTier()])}>
              {t('tariffs.form.addTier')}
            </Button>
          </div>
        )}
      </fieldset>

      <CheckField label={t('tariffs.form.verified')} checked={verified} onChange={(e) => setVerified(e.target.checked)} />
      <TextAreaField label={t('tariffs.form.note')} value={note} error={errors.note} onChange={(e) => setNote(e.target.value)} />
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button type="submit" loading={create.isPending}>{t('tariffs.form.submit')}</Button>
      </DialogActions>
    </form>
  );
}
