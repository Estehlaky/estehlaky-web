import { RefreshRead } from '@/components/ui/RefreshRead';
import { useId, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Clock3,
  Droplet,
  Eye,
  EyeOff,
  Flame,
  Inbox,
  Plus,
  ReceiptText,
  Search,
  TriangleAlert,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { isTransient } from '@/api/errors';
import { errorMessage } from '@/lib/errorMessage';
import { planning } from '@/api/planning';
import { Scene } from './Art';
import { balanceOf, recordedBalance, missingBalance, trend } from './figures';
import {
  utilities,
  useOverview,
  useCopy,
  usePrivacy,
  meterPath,
  type Meter,
  type Home,
  type Utility,
  type Overview,
} from './overview';
import './dashboard.css';

const icons = { electricity: Zap, water: Droplet, gas: Flame };
const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function Money({ value }: { value: number | null }) {
  const [hidden] = usePrivacy(),
    { tr } = useCopy();
  if (value == null) return <span>—</span>;
  return (
    <span className={'money' + (!hidden && value >= 100000 ? ' large' : '')}>
      <bdi dir="ltr">{hidden ? '••••' : number.format(value)}</bdi> <small>{tr('ج.م', 'EGP')}</small>
    </span>
  );
}
export function UtilityBalance({ meters, total }: { meters: Meter[]; total: number | null }) {
  const { tr } = useCopy();
  if (total !== null) return <Money value={total} />;
  const reason = missingBalance(meters);
  if (reason === 'empty') return <span>—</span>;
  const labels = {
    postpaid: tr('فاتورة', 'Postpaid'),
    unread: tr('سجّل الرصيد', 'Add EGP reading'),
    mixed: tr('بدون رصيد نقدي', 'No EGP data'),
    units: meters[0].utility === 'electricity' ? tr('ك.و.س فقط', 'kWh only') : tr('م³ فقط', 'm³ only'),
  };
  return <span className="balance-note">{labels[reason]}</span>;
}
export function SymbolIcon({ u, compact = false }: { u: Utility; compact?: boolean }) {
  const Icon = icons[u];
  const icon = <Icon size={compact ? 15 : 21} fill="currentColor" strokeWidth={1.6} aria-hidden />;
  return compact ? icon : <span className={'symbol ' + u}>{icon}</span>;
}
export function Reading({ m }: { m: Meter }) {
  const { tr } = useCopy();
  if (m.balance != null) return <Money value={m.balance} />;
  if (m.unit === 'Egp') return <Money value={m.reading} />;
  if (m.reading === null) return <>—</>;
  return (
    <>
      <bdi>{m.reading.toLocaleString('en-US')}</bdi>{' '}
      {m.utility === 'electricity' ? tr('ك.و.س', 'kWh') : tr('م³', 'm³')}
    </>
  );
}
export function Status({ m }: { m: Meter }) {
  const { tr } = useCopy();
  const labels = {
    ok: tr('قراءة حديثة', 'Recent reading'),
    critical: tr('رصيد حرج', 'Critical'),
    low: tr('رصيد منخفض', 'Low balance'),
    none: tr('بدون قراءة', 'No reading'),
    stale: tr('قراءة قديمة', 'Reading overdue'),
  };
  return <span className={'tag ' + m.status}>{labels[m.status]}</span>;
}
export function Loaded({
  propertyId,
  showRefresh = true,
  includeActivity = false,
  children,
}: {
  propertyId?: string;
  showRefresh?: boolean;
  includeActivity?: boolean;
  children: (data: Overview) => ReactNode;
}) {
  const { t } = useTranslation();
  const result = useOverview(propertyId, includeActivity);
  if (result.isPending) return <ListSkeleton rows={3} />;
  if (!result.data || (result.isError && !isTransient(result.error)))
    return <ErrorState message={errorMessage(result.error, t)} onRetry={() => void result.refetch()} />;
  return (
    <>
      {showRefresh && <RefreshRead query={result} />}
      {children(result.data)}
    </>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty sheet">
      <Inbox size={28} />
      {children}
    </div>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="inlineSearch">
      <Search size={18} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Hero({ data, home }: { data: Overview; home?: Home }) {
  const { count, tr, date } = useCopy(),
    [hidden, toggle] = usePrivacy();
  const b = home ? recordedBalance(data.meters) : balanceOf(data.meters);
  const latest = data.meters.reduce(
    (time, m) => Math.max(time, m.observedAt ? Date.parse(m.observedAt) : 0),
    0,
  );
  return (
    <section className={'hero' + (!hidden && (b.total ?? 0) >= 100000 ? ' wide-money' : '')}>
      <div className="rings" />
      <Scene />
      <div className="balance">
        <div className="row">
          {b.estimated
            ? tr('الرصيد بعد الشحنات المسجلة', 'Balance after logged top-ups')
            : tr('إجمالي الأرصدة المسجّلة', 'Total recorded balance')}
          <button
            className="bare"
            onClick={toggle}
            aria-label={hidden ? tr('إظهار الأرصدة', 'Show balances') : tr('إخفاء الأرصدة', 'Hide balances')}
          >
            {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        <strong>
          <Money value={b.total} />
        </strong>
        <div className="row details">
          {home ? <Users /> : <Building2 />}
          {home ? count(home.memberCount, 'members') : count(data.properties.length, 'houses')}
          <i />
          <Gauge />
          {count(data.meters.length, 'meters')}
        </div>
        <small>
          {tr('برصيد مالي', 'With EGP balance')}{' '}
          <bdi>
            {b.count} / {data.meters.length}
          </bdi>
          {latest > 0 && (
            <>
              {' '}
              · {tr('أحدث قراءة', 'Latest reading')}{' '}
              {date(new Date(latest).toISOString(), { day: 'numeric', month: 'short' })}
            </>
          )}
        </small>
      </div>
    </section>
  );
}
function Gauge() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 19a10 10 0 1 1 16 0ZM12 13l5-6" />
      <circle cx="12" cy="13" r="1" />
    </svg>
  );
}
export function Trend({ values }: { values: number[] }) {
  const id = useId();
  const min = Math.min(...values),
    range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [(i * 120) / (values.length - 1), 34 - ((v - min) / range) * 28]);
  let path = 'M' + points[0].join(' ');
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [px, py] = points[i - 1];
    path += ' C' + (px + 12) + ' ' + py + ' ' + (x - 12) + ' ' + y + ' ' + x + ' ' + y;
  }
  return (
    <svg className="trend" viewBox="-4 0 128 46" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' V46 H0 Z'} fill={'url(#' + id + ')'} />
      <path d={path} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="120" cy={points.at(-1)![1]} r="3.4" fill="currentColor" />
    </svg>
  );
}
export function Utilities({ data, home }: { data: Overview; home?: Home }) {
  const { count, service, tr } = useCopy(),
    [hidden] = usePrivacy();
  return (
    <div className="utilities">
      {utilities.map((u) => {
        const ms = data.meters.filter((m) => m.utility === u),
          points = trend(ms),
          cash = home ? recordedBalance(ms) : balanceOf(ms);
        return (
          <Link
            className={'utility ' + u}
            key={u}
            to={home ? '/properties/' + home.id + '/' + u : '/utilities/' + u}
          >
            <div className="row">
              <SymbolIcon u={u} />
              <strong>{service[u]}</strong>
              <ChevronRight size={17} className="flip end" />
            </div>
            <div className="u-data">
              <div>
                <UtilityBalance meters={ms} total={cash.total} />
                <small>
                  {cash.count > 0 && cash.count < ms.length
                    ? <>{tr('برصيد', 'With EGP')} <bdi dir="ltr">{cash.count} / {ms.length}</bdi></>
                    : count(ms.length, 'meters')}
                </small>
              </div>
              {!hidden && points.some(Boolean) && (
                <span title={tr('الشحنات خلال ٦ أشهر', 'Top-ups over six months')}>
                  <Trend values={points} />
                </span>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
export function Actions({ data }: { data: Overview }) {
  const { tr, service } = useCopy();
  const [pick, setPick] = useState<'readings' | 'recharges'>();
  const active = new Set(data.properties.filter((h) => h.canRecord).map((h) => h.id));
  const meters = data.meters.filter((m) => active.has(m.propertyId));
  const title = pick === 'readings' ? tr('إضافة قراءة', 'Add reading') : tr('تسجيل شحنة', 'Log recharge');
  if (!meters.length) return null;
  return (
    <>
      <div className="actions">
        {meters.some((m) => m.prepaid) && (
          <button className="uxbtn" onClick={() => setPick('recharges')}>
            <ReceiptText size={18} />
            {tr('تسجيل شحنة', 'Log recharge')}
          </button>
        )}
        <button className="uxbtn primary" onClick={() => setPick('readings')}>
          <Plus size={19} />
          {tr('إضافة قراءة', 'Add reading')}
        </button>
      </div>
      {pick && (
        <Dialog
          open
          onClose={() => setPick(undefined)}
          title={title}
          description={tr('اختر العداد', 'Choose meter')}
        >
          <MeterPicker
            meters={meters.filter((m) => pick === 'readings' || m.prepaid)}
            data={data}
            action={pick}
            service={service}
          />
        </Dialog>
      )}
    </>
  );
}
function MeterPicker({
  data,
  meters,
  action,
  service,
}: {
  data: Overview;
  meters: Meter[];
  action?: string;
  service: Record<Utility, string>;
}) {
  const { tr } = useCopy(),
    navigate = useNavigate();
  const [q, change] = useState('');
  const matches = (label: string) => label.toLowerCase().includes(q.toLowerCase().trim());
  const homes = new Map(data.properties.map((h) => [h.id, h.name]));
  const filtered = meters.filter((m) =>
    matches([m.label, service[m.utility], homes.get(m.propertyId)].join(' ')),
  );
  const properties = action ? [] : data.properties.filter((h) => matches(h.name));
  return (
    <div className="dash picker">
      <SearchBox
        value={q}
        onChange={change}
        placeholder={tr('ابحث عن عقار أو عداد', 'Find a property or meter')}
      />
      {!filtered.length && !properties.length && <Empty>{tr('لا توجد نتائج', 'No matches')}</Empty>}
      {properties.map((h) => (
        <Link key={h.id} className="event" to={'/properties/' + h.id}>
          <Building2 size={18} />
          <span className="grow">{h.name}</span>
        </Link>
      ))}
      {filtered.map((m) => (
        <button
          key={m.id}
          className="event"
          onClick={() =>
            navigate(meterPath(m) + '/' + (action ?? 'readings'), {
              state: action ? { addEntry: true } : undefined,
            })
          }
        >
          <SymbolIcon u={m.utility} />
          <div className="grow">
            <strong>{m.label}</strong>
            <small>
              {homes.get(m.propertyId)} · {service[m.utility]}
            </small>
          </div>
          <ChevronRight className="flip" size={18} />
        </button>
      ))}
    </div>
  );
}
export function Find({ close }: { close: () => void }) {
  const { tr, service } = useCopy();
  return (
    <Dialog open onClose={close} title={tr('بحث', 'Search')}>
      <Loaded showRefresh={false}>{(data) => <MeterPicker data={data} meters={data.meters} service={service} />}</Loaded>
    </Dialog>
  );
}
export function Attention({ data }: { data: Overview }) {
  const { tr } = useCopy();
  const homes = new Map(data.properties.map((h) => [h.id, h.name]));
  const items = data.meters
    .filter((m) => m.status !== 'ok')
    .sort(
      (a, b) =>
        ['critical', 'low', 'stale', 'none'].indexOf(a.status) -
        ['critical', 'low', 'stale', 'none'].indexOf(b.status),
    );
  const [all, expand] = useState(false);
  return (
    <section className="sheet notices">
      <div className="sectiontitle">
        <h2>
          {tr('يحتاج انتباهك', 'Needs attention')}
          {!!items.length && <span className="pill warm">{items.length}</span>}
        </h2>
        {items.length > 2 ? (
          <button className="link" onClick={() => expand(!all)}>
            {all ? tr('عرض أقل', 'Show less') : tr('عرض الكل', 'View all')}
          </button>
        ) : (
          <Link className="link" to="/notifications">
            {tr('الإشعارات', 'Inbox')}
          </Link>
        )}
      </div>
      {!items.length && (
        <p className="row">
          <Check size={18} />
          {tr('لا توجد تنبيهات للعدادات', 'No meter alerts')}
        </p>
      )}
      {(all ? items : items.slice(0, 2)).map((m) => {
        const low = ['critical', 'low'].includes(m.status);
        return (
          <Link key={m.id} className="event" to={meterPath(m)}>
            <span className={'noticeIcon ' + (low ? 'warm' : '')}>
              {low ? <TriangleAlert size={20} /> : <Clock3 size={20} />}
            </span>
            <div className="grow">
              <strong>
                {low ? tr('رصيد منخفض', 'Low balance') : tr('مطلوب قراءة', 'Reading due')} · {m.label}
              </strong>
              <small>
                {homes.get(m.propertyId)}
                {low && (
                  <>
                    {' '}
                    · <Reading m={m} />
                  </>
                )}
              </small>
            </div>
            <ChevronRight size={17} className="flip" />
          </Link>
        );
      })}
    </section>
  );
}
export function BudgetCard({ data }: { data: Overview }) {
  const { tr } = useCopy(),
    [hidden] = usePrivacy();
  const homes = data.properties.filter((h) => h.budget != null);
  const [selected, select] = useState('');
  const h = homes.find((a) => a.id === selected) ?? homes[0];
  const month = data.asOf.slice(0, 7);
  const budget = useQuery({
    queryKey: ['budgets', h?.id, month],
    queryFn: () => planning.history(h.id, month),
    enabled: !!h,
  });
  const result = budget.data
    ?.find((r) => r.month.slice(0, 7) === month)
    ?.results.find((row) => row.category === 'Total');
  const id = h?.id ?? (data.properties.length === 1 ? data.properties[0].id : undefined);
  return (
    <section className="sheet budget">
      <div className="sectiontitle">
        <h2>{tr('ميزانية الشهر', 'Monthly budget')}</h2>
        <Link to={id ? '/planning?resource=' + id : '/planning'} className="link">
          {tr('التخطيط', 'Plan')}
          <ArrowRight size={16} className="flip" />
        </Link>
      </div>
      {homes.length > 1 ? (
        <select
          value={h.id}
          onChange={(e) => select(e.target.value)}
          aria-label={tr('اختر العقار', 'Choose property')}
        >
          {homes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      ) : h ? (
        <small>{h.name}</small>
      ) : null}
      {!h ? (
        <p>
          {tr('حدّد ميزانية للعقار لمتابعة الإنفاق هنا.', 'Set a monthly property budget to track it here.')}
        </p>
      ) : (
        <>
          <div className="row">
            <Wallet size={18} />
            {tr('الحد الشهري', 'Monthly limit')}
            <b className="end">
              <Money value={h.budget} />
            </b>
          </div>
          {budget.isError ? (
            <button className="link" onClick={() => void budget.refetch()}>
              {tr('إعادة المحاولة', 'Retry')}
            </button>
          ) : budget.isPending ? (
            <ListSkeleton rows={1} />
          ) : result?.percent != null ? (
            <>
              <div className={'track ' + (result.percent >= 100 ? 'exceed' : '')}>
                <i style={{ width: (hidden ? 0 : Math.min(100, result.percent)) + '%' }} />
              </div>
              <div className="row small">
                {tr('المصروفات', 'Spent')} <Money value={result.spent} />
                <b className="end">{hidden ? '••' : Math.round(result.percent)}%</b>
              </div>
            </>
          ) : (
            <p>{tr('القراءات غير كافية لحساب المصروفات.', 'Insufficient readings to calculate spending.')}</p>
          )}
        </>
      )}
    </section>
  );
}
