import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, Filter, Plus } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Dialog } from '@/components/ui/Dialog';
import { Loaded, UtilityBalance, Reading, Status, SymbolIcon, SearchBox, Empty } from './Cards';
import { meterPath, useCopy, utilities, type Utility, type Overview } from './overview';
import { balanceOf } from './figures';

export function AllMeters() {
  const { utility } = useParams();
  const { tr, service } = useCopy();
  useDocumentTitle(
    utilities.includes(utility as Utility) ? service[utility as Utility] : tr('العدادات', 'Meters'),
  );
  if (!utilities.includes(utility as Utility)) return <Navigate to="/properties" replace />;
  return <MeterCards key={utility} utility={utility as Utility} />;
}
export function MeterCards({
  utility,
  propertyId,
  add,
}: {
  utility: Utility;
  propertyId?: string;
  add?: () => void;
}) {
  return (
    <Loaded propertyId={propertyId}>
      {(data) => <List data={data} utility={utility} propertyId={propertyId} add={add} />}
    </Loaded>
  );
}
function List({
  data,
  utility,
  propertyId,
  add,
}: {
  data: Overview;
  utility: Utility;
  propertyId?: string;
  add?: () => void;
}) {
  const { service, tr, count, date } = useCopy();
  const [term, search] = useState(''),
    [filter, setFilter] = useState('all'),
    [choose, setChoose] = useState(false),
    [size, show] = useState(24);
  const homes = new Map(data.properties.map((h) => [h.id, h.name]));
  const editable = data.properties.filter((h) => h.canManage);
  const all = data.meters.filter((m) => m.utility === utility);
  const summary = balanceOf(all);
  const meters = all.filter(
    (m) =>
      [m.label, homes.get(m.propertyId)].join(' ').toLowerCase().includes(term.toLowerCase().trim()) &&
      (filter === 'all' ||
        (filter === 'attention' ? m.status !== 'ok' : filter === 'prepaid' ? m.prepaid : !m.prepaid)),
  );
  return (
    <>
      <div className="dash">
        <div className="view">
          {!propertyId && (
            <Link className="back-link" to="/properties">
              <ArrowLeft size={16} className="flip" />
              {tr('الرئيسية', 'Home')}
            </Link>
          )}
          <div className={'heading' + (propertyId ? '' : ' service-head')}>
            {propertyId ? (
              <h2>{tr('عدادات ' + service[utility], service[utility] + ' meters')}</h2>
            ) : (
              <div>
                <h1>{tr('عدادات ' + service[utility], service[utility] + ' meters')}</h1>
                <div className="subtitle">{tr('كل العقارات', 'All properties')}</div>
              </div>
            )}
            {(add || (!propertyId && editable.length > 0)) && (
              <button className="uxbtn primary" onClick={add ?? (() => setChoose(true))}>
                <Plus size={17} />
                {tr('إضافة عداد', 'Add meter')}
              </button>
            )}
          </div>
          <section className={'sheet utility summary ' + utility}>
            <SymbolIcon u={utility} />
            <div className="grow">
              <span>
                {summary.estimated
                  ? tr('الرصيد بعد الشحنات', 'Balance with top-ups')
                  : tr('الرصيد المسجّل', 'Recorded balance')}
              </span>
              <div>
                <UtilityBalance meters={all} total={summary.total} />
              </div>
            </div>
            <span>
              {count(all.length, 'meters')} · {tr('برصيد مالي', 'with EGP')} {summary.count}
            </span>
          </section>
          <div className="filters">
            <SearchBox value={term} onChange={search} placeholder={tr('ابحث عن عداد', 'Find meter')} />
            <label className="select">
              <Filter size={16} />
              <select
                value={filter}
                aria-label={tr('تصفية', 'Filter')}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">{tr('كل العدادات', 'All meters')}</option>
                <option value="attention">{tr('تحتاج انتباهك', 'Needs attention')}</option>
                <option value="prepaid">{tr('مسبق الدفع', 'Prepaid')}</option>
                <option value="bill">{tr('فاتورة', 'Postpaid')}</option>
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
          <div className="cards">
            {meters.slice(0, size).map((m) => (
              <Link key={m.id} to={meterPath(m)} className="sheet meter-row">
                <SymbolIcon u={m.utility} />
                <div className="grow">
                  <h3>{m.label}</h3>
                  <small>
                    {homes.get(m.propertyId)} ·{' '}
                    {m.prepaid ? tr('مسبق الدفع', 'Prepaid') : tr('فاتورة', 'Postpaid')}
                  </small>
                  {m.observedAt && (
                    <small>
                      {tr('قراءة', 'Read')} · {date(m.observedAt)}
                    </small>
                  )}
                </div>
                <Status m={m} />
                <div className="reading">
                  <strong>
                    <Reading m={m} />
                  </strong>
                  <small>
                    {m.daysLeft !== null
                      ? tr('يكفي تقريبًا ', 'About ') + m.daysLeft + tr(' يوم', ' days')
                      : m.sinceReading > 0
                        ? tr('شامل الشحنات اللاحقة', 'Includes later top-ups')
                        : m.observedAt
                          ? tr('آخر قراءة', 'Latest reading')
                          : ''}
                  </small>
                </div>
                <ChevronRight className="flip" size={18} />
              </Link>
            ))}
          </div>
          {!meters.length && (
            <Empty>
              {all.length
                ? tr('لا توجد نتائج مطابقة', 'No matches')
                : tr('لا توجد عدادات لهذا المرفق بعد', 'No meters for this utility yet')}
            </Empty>
          )}
          {size < meters.length && (
            <button className="uxbtn" onClick={() => show(size + 24)}>
              {tr('عرض المزيد', 'Show more')}
            </button>
          )}
        </div>
      </div>
      <Dialog open={choose} onClose={() => setChoose(false)} title={tr('اختر العقار', 'Choose property')}>
        <div className="dash">
          {editable.map((h) => (
            <Link
              key={h.id}
              className="event"
              to={'/properties/' + h.id + '/' + utility}
              state={{ addMeter: true }}
            >
              <span className="grow">{h.name}</span>
            </Link>
          ))}
        </div>
      </Dialog>
    </>
  );
}
