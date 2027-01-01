import { RefreshRead } from '@/components/ui/RefreshRead';
import { canDisplay } from '@/api/readPolicy';
import { useState } from 'react';
import { Info, Plus, Receipt } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import type { BillingMode, MeterCategory } from '@/api/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SelectField } from '@/components/ui/Fields';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { AppRole, useHasRole } from '@/auth/useRoles';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { useLabels } from '@/features/electricity/labels';
import { TariffForm } from './TariffForm';
import { TariffTiers } from './TariffTiers';
import { VerifyTariffButton } from './VerifyTariffButton';
import { useInForceTariff, useTariffs } from './queries';

export function TariffsPage() {
  const { t, i18n } = useTranslation();
  const labels = useLabels();
  const fmt = useFormat();
  const [params, setParams] = useSearchParams();
  const selectedUtility = params.get('utility');
  const utility = selectedUtility === 'water' || selectedUtility === 'gas' ? selectedUtility : undefined;
  const title = t(utility === 'water' ? 'volume.waterTariffs' : utility === 'gas' ? 'volume.gasTariffs' : 'tariffs.title');
  useDocumentTitle(title);
  const [category, setCategory] = useState<MeterCategory | ''>('');
  const [billing, setBilling] = useState<BillingMode | ''>('');
  const isAdmin = useHasRole(AppRole.Admin);
  const [adding, setAdding] = useState(false);
  const list = useTariffs({ category: category || undefined, billingMode: billing || undefined }, utility);
  // "In force now" can only be asked for one category and billing mode at a time.
  const inForce = useInForceTariff(category || undefined, billing || undefined, utility);

  return (
    <div className="stack-lg">
      <PageHeader
        title={title}
        description={t(utility ? 'volume.tariffSubtitle' : 'tariffs.subtitle')}
        actions={
          // Display only: the API refuses a non-admin with 403 whatever this page shows.
          isAdmin ? (
            <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setAdding(true)}>
              {t('tariffs.add')}
            </Button>
          ) : undefined
        }
      />

      {list.savedAt ? (
        <div className="panel stack" role="status">
          <p>{i18n.dir() === 'rtl' ? 'أسعار محفوظة للعرض فقط حتى التحقق من الخادم' : 'Saved rates for preview while awaiting verification'}</p>
          <RefreshRead query={{ ...list, dataUpdatedAt: list.savedAt }} />
        </div>
      ) : <RefreshRead query={list} related={category && billing ? inForce : undefined} />}
      <div className="filters">
        <SelectField label={t('volume.utility')} value={utility ?? 'electricity'} onChange={(e) => {
          const kind = e.target.value;
          setAdding(false);
          setParams((current) => {
            const next = new URLSearchParams(current);
            if (kind === 'electricity') next.delete('utility');
            else next.set('utility', kind);
            return next;
          });
        }}>
          <option value="electricity">{t('properties.tabs.electricity')}</option>
          <option value="water">{t('volume.water')}</option>
          <option value="gas">{t('volume.gas')}</option>
        </SelectField>
        <SelectField label={t('tariffs.category')} value={category} onChange={(e) => setCategory(e.target.value as MeterCategory | '')}>
          <option value="">{t('tariffs.all')}</option>
          {(['Household', 'Commercial', 'CodeMeter'] as const).map((c) => <option key={c} value={c}>{labels.category[c]}</option>)}
        </SelectField>
        <SelectField label={t('tariffs.billing')} value={billing} onChange={(e) => setBilling(e.target.value as BillingMode | '')}>
          <option value="">{t('tariffs.all')}</option>
          {(['Prepaid', 'Postpaid'] as const).map((b) => <option key={b} value={b}>{labels.billing[b]}</option>)}
        </SelectField>
      </div>

      {list.isPending ? (
        <ListSkeleton rows={3} />
      ) : !list.data || !canDisplay(list) ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={<Receipt size={26} />} title={t('tariffs.empty.title')} body={t('tariffs.empty.body')} />
      ) : (
        <div className="stack">
          {list.data.map((tariff) => (
            <section key={tariff.id} className="panel">
              {'name' in tariff && typeof tariff.name === 'string' && <h2>{tariff.name}</h2>}
              <div className="row">
                <strong>{t('tariffs.meta', { type: labels.category[tariff.category], mode: labels.billing[tariff.billingMode] })}</strong>
                {inForce.data?.id === tariff.id && <span className="badge badge-success">{t('tariffs.inForce')}</span>}
                <span className={tariff.isVerified ? 'badge badge-success' : 'badge badge-warning'}>
                  {tariff.isVerified ? t('tariffs.verified') : t('tariffs.unverified')}
                </span>
                {isAdmin && !list.savedAt && <VerifyTariffButton tariff={tariff} utility={utility} />}
              </div>
              <p className="muted">{t('tariffs.effective', { date: fmt.date(tariff.effectiveFrom) })}</p>
              {tariff.isVerified && tariff.verifiedAt && (
                <div className="row">
                  <span className="muted">{t('tariffs.verify.verifiedAt', { date: fmt.dateTime(tariff.verifiedAt) })}</span>
                  {isAdmin && tariff.verifiedByUserId && (
                    <Link className="link-btn" to={`/admin/audit?userId=${tariff.verifiedByUserId}`}>
                      {t('tariffs.verify.reviewerAudit')}
                    </Link>
                  )}
                </div>
              )}
              {tariff.note && (
                <div className="tariff-note" dir="auto">
                  <Info size={16} aria-hidden="true" />
                  <p>{tariff.note}</p>
                </div>
              )}
              <TariffTiers tiers={tariff.tiers} cubicMetres={Boolean(utility)} />
            </section>
          ))}
        </div>
      )}

      {isAdmin && (
        <Dialog open={adding} onClose={() => setAdding(false)} title={t('tariffs.form.title')} description={t('tariffs.form.description')}>
          <TariffForm key={utility ?? 'electricity'} utility={utility} onClose={() => setAdding(false)} />
        </Dialog>
      )}
    </div>
  );
}
