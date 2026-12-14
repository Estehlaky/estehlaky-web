import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { Alert, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useFormat } from '@/hooks/useFormat';
import { isDecimal, parseDecimal } from '@/lib/numbers';
import { errorMessage } from '@/lib/errorMessage';
import { TariffTiers } from '@/features/tariffs/TariffTiers';
import { useInForceTariff } from '@/features/tariffs/queries';
import { useLabels } from './labels';
import { useMeterContext } from './meterContext';
import { useEstimate } from './queries';

const MAX_KWH = 1_000_000;

export function PricingTab() {
  const { t } = useTranslation();
  const { meter } = useMeterContext();
  const labels = useLabels();
  const fmt = useFormat();
  const [input, setInput] = useState('');
  const [kwh, setKwh] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const estimate = useEstimate(meter.id, kwh);
  const inForce = useInForceTariff(meter.category, meter.billingMode);
  const money = (n: number, currency: string) => t('electricity.amount', { value: fmt.number(n), unit: currency });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = isDecimal(input) ? parseDecimal(input) : null;
    if (n === null || n < 0 || n > MAX_KWH) {
      setError(t('validation.kwh'));
      return;
    }
    setError(null);
    setKwh(n);
  };

  return (
    <div className="stack-lg">
      <section className="panel">
        <h2>{t('electricity.pricing.title')}</h2>
        <p className="muted">{t('electricity.pricing.subtitle')}</p>
        <form className="filters" noValidate onSubmit={submit}>
          <TextField
            label={t('electricity.pricing.kwh')}
            inputMode="decimal"
            dir="ltr"
            className="input-ltr"
            value={input}
            error={error ?? undefined}
            onChange={(e) => setInput(e.target.value)}
          />
          <Button type="submit" loading={estimate.isFetching}>
            {t('electricity.pricing.submit')}
          </Button>
        </form>

        {kwh !== null &&
          (estimate.isPending ? (
            <ListSkeleton rows={2} />
          ) : estimate.isError ? (
            <ErrorState message={errorMessage(estimate.error, t)} onRetry={() => void estimate.refetch()} />
          ) : (
            <div className="stack">
              <p className="muted">
                {t('electricity.pricing.cycle', { from: fmt.date(estimate.data.cycleStart), to: fmt.date(estimate.data.cycleEnd) })}
              </p>
              <div className="table-wrap">
                <table className="tier-table">
                  <thead>
                    <tr>
                      <th scope="col" className="col-tier">{t('electricity.pricing.cols.tier')}</th>
                      <th scope="col" className="col-num">{t('electricity.pricing.cols.kwh')}</th>
                      <th scope="col" className="col-num">{t('electricity.pricing.cols.price')}</th>
                      <th scope="col" className="col-num">{t('electricity.pricing.cols.amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estimate.data.lines.map((l) => (
                      <tr key={l.tier}>
                        <td className="col-tier"><span className="tier-no">{l.tier}</span></td>
                        <td className="num">{fmt.number(l.kwh)}</td>
                        <td className="num">{fmt.number(l.pricePerKwh)}</td>
                        <td className="num">{fmt.number(l.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>{t('electricity.pricing.energy')}</td>
                      <td className="num">{fmt.number(estimate.data.energy)}</td>
                    </tr>
                    <tr>
                      <td colSpan={3}>{t('electricity.pricing.serviceFee')}</td>
                      <td className="num">{fmt.number(estimate.data.serviceFee)}</td>
                    </tr>
                    <tr className="tier-total">
                      <td colSpan={3}>{t('electricity.pricing.total')}</td>
                      <td className="num">{money(estimate.data.total, estimate.data.currency)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {!estimate.data.tariffIsVerified && <Alert tone="warning">{t('electricity.pricing.unverified')}</Alert>}
            </div>
          ))}
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>{t('electricity.pricing.inForceTitle')}</h2>
          <Link to="/tariffs" className="link-btn">
            {t('electricity.pricing.allTariffs')}
          </Link>
        </div>
        {inForce.isPending ? (
          <ListSkeleton rows={1} />
        ) : inForce.isError ? (
          <p className="muted">{errorMessage(inForce.error, t)}</p>
        ) : (
          <div className="stack">
            <p className="muted">
              {t('electricity.pricing.inForceMeta', {
                type: labels.category[meter.category],
                mode: labels.billing[meter.billingMode],
                date: fmt.date(inForce.data.effectiveFrom),
              })}{' '}
              {!inForce.data.isVerified && t('tariffs.unverified')}
            </p>
            <TariffTiers tiers={inForce.data.tiers} />
          </div>
        )}
      </section>
    </div>
  );
}
