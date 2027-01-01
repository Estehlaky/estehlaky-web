import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Money, SymbolIcon } from './Cards';
import { meterPath, useCopy, usePrivacy, type Meter, type Overview } from './overview';
import { trend } from './figures';

export function MeterActivity({ data }: { data: Overview }) {
  const { tr } = useCopy();
  const [expanded, setExpanded] = useState(false);
  if (!data.meters.length) return null;
  const charges = trend(data.meters)[5];
  const estimatedBalances = data.meters.filter(m => m.activity?.equivalentEgp != null);
  const estimate = estimatedBalances.reduce((n, m) => n + Math.round(m.activity!.equivalentEgp! * 100), 0) / 100;
  const hasPrepaid = data.meters.some(m => m.prepaid);
  const unverified = estimatedBalances.some(m => m.activity?.rateVerified === false);
  const hasConversion = data.meters.some(({ activity: a }) =>
    a && [a.equivalentEgp, a.equivalentSpentEgp, a.equivalentUnits, a.equivalentUsedUnits].some(v => v != null));
  return (
    <section className="sheet meter-activity">
      <div className="sectiontitle">
        <h2>{tr('حركة العدادات هذا الشهر', 'Meters this month')}</h2>
        {hasPrepaid && <span>{tr('إجمالي الشحنات', 'All top-ups')} · <Money value={charges} /></span>}
      </div>
      <p>{tr('الشحنات من أول الشهر بتوقيت UTC. الاستهلاك محسوب للفترة الموضّحة تحت كل عداد حتى آخر قراءة.',
        'Top-ups since the start of the UTC month. Usage covers the dates shown for each meter through its last reading.')}</p>
      {estimatedBalances.length > 0 && <p>{tr('قيمة الأرصدة بالوحدات فقط', 'Value of units-only balances')} ≈ <Money value={estimate} />
        {' · '}{tr('عدد العدادات المحوّلة', 'Meters converted')} {estimatedBalances.length}
        {unverified && tr(' · تشمل تعريفة غير موثّقة', ' · Includes an unverified tariff')}</p>}
      {(expanded ? data.meters : data.meters.slice(0, 3)).map(m => <MeterLine key={m.utility + m.id} m={m} />)}
      {data.meters.length > 3 && <button className="link meter-expand" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>
        {expanded ? tr('عرض أقل', 'Show fewer') : tr('عرض كل العدادات', 'Show all meters') + ' (' + data.meters.length + ')'}
      </button>}
      {hasConversion && <p>{tr('≈ قيمة تقديرية. تحويل الرصيد يبدأ من أول شريحة دون خصومات أو رسوم، والتكلفة حسب دورة التعريفة عند توفر الاستهلاك. التقديرات خارج إجمالي الرصيد المسجّل.',
        '≈ Estimate. Balance conversions start at tier one before fees and deductions. Measured usage uses billing-cycle prices. Estimates are excluded from recorded balances.')}</p>}
    </section>
  );
}

function MeterLine({ m }: { m: Meter }) {
  const { tr, date, service } = useCopy();
  const [hidden] = usePrivacy();
  const a = m.activity;
  const units = (v: number) => <span><bdi>{hidden ? '••••' : v.toLocaleString('en-US', { maximumFractionDigits: 2 })}</bdi>{' '}
    {m.utility === 'electricity' ? tr('ك.و.س', 'kWh') : tr('م³', 'm³')}</span>;
  const estimate = tr('تقديري', 'Estimate');
  const single = a && a.from === a.to;
  const newer = m.lastRechargeAt && m.observedAt && Date.parse(m.lastRechargeAt) > Date.parse(m.observedAt);
  const converted = a && [a.equivalentEgp, a.equivalentSpentEgp, a.equivalentUnits, a.equivalentUsedUnits].some(v => v != null);
  const missing = !a || (a.spentEgp == null && a.usedUnits == null && a.equivalentUsedUnits == null);
  return (
    <article className="meter-line">
      <header>
        <SymbolIcon u={m.utility} />
        <div>
          <Link className="link" to={meterPath(m) + '/analytics'}>{service[m.utility]} · <bdi>{m.label}</bdi></Link>
          <small>{a && !single ? <>{date(a.from)} – {date(a.to)}</> : m.observedAt ? date(m.observedAt) : tr('بلا قراءات', 'No readings')}</small>
        </div>
      </header>
      <dl>
        {m.prepaid && <div>
          <dt>{tr('شحنت هذا الشهر', 'Topped up this month')}</dt>
          <dd><Money value={m.monthlyRecharges[5]} /></dd>
          {a && Math.abs(a.recharged - m.monthlyRecharges[5]) >= 0.005 &&
            <small>{tr('داخل فترة الحساب', 'In measured period')} <Money value={a.recharged} /></small>}
        </div>}
        <div>
          <dt>{tr('استهلكت', 'Used')}</dt>
          <dd>
            {a?.spentEgp != null && <span>{a.spendingEstimated && '≈ '}<Money value={a.spentEgp} /></span>}
            {a?.usedUnits != null && <span>{a.usedEstimated && '≈ '}{units(a.usedUnits)}</span>}
            {a?.equivalentUsedUnits != null && <small>≈ {units(a.equivalentUsedUnits)}</small>}
            {a?.equivalentSpentEgp != null && <small>≈ <Money value={a.equivalentSpentEgp} /></small>}
            {missing && <small>{tr('غير متاح', 'Unavailable')}</small>}
          </dd>
        </div>
        <div>
          <dt>{m.prepaid ? tr('المتبقي بآخر قراءة', 'Left at last reading') : tr('مؤشر العداد', 'Meter index')}</dt>
          <dd>
            {m.balance != null && <Money value={Math.round((m.balance - m.sinceReading) * 100) / 100} />}
            {m.unit !== 'Egp' && m.reading != null && units(m.reading)}
            {m.reading == null && <small>{tr('غير معروف', 'Unknown')}</small>}
            {a?.equivalentEgp != null && <small>≈ <Money value={a.equivalentEgp} /></small>}
            {a?.equivalentUnits != null && <small>≈ {units(a.equivalentUnits)}</small>}
          </dd>
        </div>
      </dl>
      <div className="meter-notes">
        {missing && <Link className="link" to={meterPath(m) + (single || !a ? '/readings' : '/analytics')}>
          {!m.observedAt ? tr('أضف أول قراءة', 'Add first reading') : !a || single
            ? tr('أضف قراءة أخرى لحساب الاستهلاك', 'Add another reading to measure usage')
            : tr('راجع القراءات والشحنات', 'Check readings and top-ups')}</Link>}
        {a?.openingEgp != null && !single && <span>{tr('رصيد البداية', 'Opening balance')} {a.openingEstimated && '≈ '}<Money value={a.openingEgp} /></span>}
        {newer && m.balance != null && <span>{tr('بعد الشحن وقبل خصم أي استهلاك جديد', 'After top-ups before any new usage')} <Money value={m.balance} /></span>}
        {newer && <span>{tr('فيه شحن بعد آخر قراءة. سجّل قراءة جديدة لتأكيد المتبقي.', 'A later top-up is logged. Add a reading to confirm what remains.')}</span>}
        {converted && a.rateVerified === false && <span>{estimate} · {tr('التعريفة غير موثّقة', 'Unverified tariff')}</span>}
        {a && m.prepaid && a.rateVerified == null && !m.unit.endsWith('AndEgp') &&
          <span>{tr('لا توجد تعريفة سارية للتحويل', 'No applicable tariff for conversion')}</span>}
        <Link className="link" to={meterPath(m) + '/analytics'}>{tr('اختيار فترة', 'Choose dates')}</Link>
      </div>
    </article>
  );
}
