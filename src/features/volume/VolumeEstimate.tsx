import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/errors';
import { volumeApi } from '@/api/volume';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useFormat } from '@/hooks/useFormat';
import { fromLocalInput } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { useVolumeMeter } from './volumeContext';

export function VolumeEstimate() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const { utility, meter } = useVolumeMeter();
  const [error, setError] = useState(false);
  const quote = useMutation({ mutationFn: ({ quantity, at }: { quantity: number; at?: string }) => volumeApi.estimate(utility, meter.id, quantity, at) });
  const result = quote.data;
  const missing = quote.error instanceof ApiError && quote.error.code === 'Tariff.NotFound';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quote.isPending) return;
    const fields = new FormData(event.currentTarget);
    const raw = String(fields.get('quantity') ?? '');
    const quantity = parseDecimal(raw);
    if (quantity === null || quantity > 1_000_000 || !isDecimal(raw)) {
      setError(true);
      return;
    }
    setError(false);
    const at = String(fields.get('at') ?? '');
    quote.mutate({ quantity, at: at ? fromLocalInput(at) : undefined });
  }

  return (
    <div className="stack-lg">
      <form className="panel stack" onSubmit={submit}>
        <h3>{t('volume.pricing')}</h3>
        <div className="filters">
          <TextField name="quantity" label={t('volume.quantity')} inputMode="decimal" required error={error ? t('volume.invalidQuantity') : undefined} />
          <TextField name="at" label={t('volume.estimateAt')} type="datetime-local" />
        </div>
        {quote.isError && <Alert>{errorMessage(quote.error, t)} {missing && (
          <Link to={`/tariffs?utility=${utility}`} className="link-btn">{t('nav.tariffs')}</Link>
        )}</Alert>}
        <div><Button type="submit" loading={quote.isPending}>{t('volume.estimate')}</Button></div>
      </form>
      {result && (
        <section className="panel stack" aria-live="polite">
          <div className="section-head">
            <div className="stack-sm">
              <h3>{result.tariffName}</h3>
              <p className="muted">{t('volume.cycle', { from: fmt.dateTime(result.cycleStart), to: fmt.dateTime(result.cycleEnd) })}</p>
            </div>
            <span className={result.tariffIsVerified ? 'badge badge-success' : 'badge badge-warning'}>
              {t(result.tariffIsVerified ? 'tariffs.verified' : 'tariffs.unverified')}
            </span>
          </div>
          {result.lines.length > 0 && (
            <div className="table-wrap">
              <table className="tier-table">
                <thead><tr><th scope="col">{t('tariffs.cols.tier')}</th><th scope="col">{t('volume.quantity')}</th><th scope="col">{t('volume.rate')}</th><th scope="col">{t('volume.amountEgp')}</th></tr></thead>
                <tbody>{result.lines.map((line) => (
                  <tr key={line.tierOrder}><td>{line.tierOrder}</td><td>{fmt.number(line.kwh)}</td><td>{fmt.number(line.pricePerKwh)}</td><td>{fmt.number(line.amount)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <div className="row">
            <span>{t('volume.serviceFee', { value: fmt.number(result.serviceFee) })}</span>
            <strong>{t('volume.total', { value: fmt.number(result.total) })}</strong>
          </div>
        </section>
      )}
    </div>
  );
}
