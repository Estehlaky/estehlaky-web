import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Loaded, Money, SymbolIcon, Empty } from './Cards';
import { meterPath, utilities, useCopy, usePrivacy, type Overview } from './overview';
import { trend } from './figures';

export function Analytics() {
  const { tr } = useCopy();
  useDocumentTitle(tr('التحليلات', 'Analytics'));
  return <Loaded>{(data) => <Report data={data} />}</Loaded>;
}

function Report({ data }: { data: Overview }) {
  const { service, tr, date } = useCopy(),
    [hidden] = usePrivacy();
  const [scope, setScope] = useState('all'),
    [i, setMonth] = useState(5);
  const now = new Date(data.asOf);
  const meters = data.meters.filter((m) => scope === 'all' || m.propertyId === scope);
  const values = trend(meters);
  const homes = new Map(data.properties.map((h) => [h.id, h.name]));
  const month = (index: number) =>
    date(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1)).toISOString(), {
      month: 'short',
      timeZone: 'UTC',
    });
  return (
    <div className="dash">
      <div className="view">
        <div className="heading">
          <div>
            <h1>{tr('التحليلات', 'Analytics')}</h1>
            <p>
              {tr(
                'الشحنات المسجّلة بالجنيه خلال ستة أشهر. اختَر عدادًا لعرض تحليلات استهلاكه.',
                'Six months of recorded top-ups in EGP. Choose a meter to see actual consumption.',
              )}
            </p>
          </div>
          <label className="select">
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label={tr('العقار', 'Property')}
            >
              <option value="all">{tr('كل العقارات', 'All properties')}</option>
              {data.properties.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </label>
        </div>
        {!!meters.length && (
          <>
            <section className="sheet">
              <h2>
                {month(i)} · <Money value={values[i]} />
              </h2>
              {values.some(Boolean) ? (
                <div className="bars">
                  {values.map((v, j) => (
                    <button key={j} aria-pressed={i === j} onClick={() => setMonth(j)}>
                      <i
                        style={{ height: hidden ? '2%' : Math.max(1, (80 * v) / Math.max(...values)) + '%' }}
                      />
                      {month(j)}
                    </button>
                  ))}
                </div>
              ) : (
                <p>{tr('لا توجد شحنات في الفترة المحددة', 'No top-ups during this period')}</p>
              )}
            </section>
            <div className="utilities">
              {utilities.map((u) => (
                <div key={u} className={'utility ' + u}>
                  <div className="row">
                    <SymbolIcon u={u} />
                    {service[u]}
                  </div>
                  <Money value={trend(meters.filter((m) => m.utility === u))[i]} />
                </div>
              ))}
            </div>
          </>
        )}
        <section className="sheet">
          <h2>{tr('تحليل الاستهلاك', 'Consumption analysis')}</h2>
          {!meters.length && <Empty>{tr('لا توجد عدادات', 'No meters yet')}</Empty>}
          {meters.map((m) => (
            <Link key={m.id} className="event" to={meterPath(m) + '/analytics'}>
              <SymbolIcon u={m.utility} />
              <div className="grow">
                <strong>{m.label}</strong>
                <small>
                  {homes.get(m.propertyId)} · {service[m.utility]}
                </small>
              </div>
              <ChevronRight className="flip" size={17} />
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
