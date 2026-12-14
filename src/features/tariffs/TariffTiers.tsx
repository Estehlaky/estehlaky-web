import { useTranslation } from 'react-i18next';
import type { TariffTierDto } from '@/api/types';
import { useFormat } from '@/hooks/useFormat';

/** The tiers of one tariff version, in the order consumption moves through them. */
export function TariffTiers({ tiers, cubicMetres = false }: { tiers: TariffTierDto[]; cubicMetres?: boolean }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  return (
    <div className="table-wrap">
      <table className="tier-table">
        <thead>
          <tr>
            <th scope="col" className="col-tier">{t('tariffs.cols.tier')}</th>
            <th scope="col">{t(cubicMetres ? 'volume.quantity' : 'tariffs.cols.range')}</th>
            <th scope="col" className="col-num">{t(cubicMetres ? 'volume.rate' : 'tariffs.cols.price')}</th>
            <th scope="col" className="col-num">{t('tariffs.cols.fee')}</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((x) => (
            <tr key={x.order}>
              <td className="col-tier"><span className="tier-no">{x.order}</span></td>
              <td>
                {x.upToKwh === null
                  ? t('tariffs.andAbove', { from: fmt.number(x.fromKwh) })
                  : t('tariffs.range', { from: fmt.number(x.fromKwh), to: fmt.number(x.upToKwh) })}
              </td>
              <td className="num">{fmt.number(x.pricePerKwh)}</td>
              <td className="num">{fmt.number(x.serviceFee)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
