import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Bell,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  Filter,
  HousePlus,
  KeyRound,
  LayoutGrid,
  Plus,
  Rows3,
  Star,
  Users,
} from 'lucide-react';
import { useUser } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useRoleLabels } from '@/hooks/useRoleLabels';
import { toRole } from '@/api/normalize';
import { CreatePropertyDialog, JoinPropertyDialog } from './dialogs';
import {
  Actions,
  Attention,
  BudgetCard,
  Empty,
  Hero,
  Loaded,
  Money,
  SearchBox,
  SymbolIcon,
  Utilities,
} from '../dashboard/Cards';
import { HouseArt, Scene } from '../dashboard/Art';
import { useCopy, useFavorites, utilities, type Overview } from '../dashboard/overview';
import { balanceOf } from '../dashboard/figures';

export function PropertiesPage({ directory = false }: { directory?: boolean }) {
  const { tr } = useCopy();
  useDocumentTitle(directory ? tr('عقاراتي', 'My properties') : tr('الرئيسية', 'Home'));
  return <Loaded>{(data) => <Dashboard key={String(directory)} data={data} directory={directory} />}</Loaded>;
}
function Dashboard({ data, directory }: { data: Overview; directory: boolean }) {
  const { tr, date } = useCopy(),
    { t } = useTranslation(),
    user = useUser();
  const [dialog, show] = useState<'create' | 'join'>();
  const create = (
    <button className="uxbtn primary" onClick={() => show('create')}>
      <Plus size={18} />
      {t('properties.create.action')}
    </button>
  );
  const join = (
    <button className="uxbtn" onClick={() => show('join')}>
      <KeyRound size={17} />
      {t('properties.join.action')}
    </button>
  );
  const first = user.fullName?.trim().split(/\s+/)[0];
  return (
    <>
      <div className={'dash' + (!directory ? ' dashboard-home' : '')}>
        <div className={'view ' + (!directory ? 'view-home' : 'view-properties')}>
          {!data.properties.length ? (
            <section className="welcome sheet">
              <div className="sceneArea">
                <Scene />
              </div>
              <h1>{tr('أهلًا بك في استهلاكي!', 'Welcome to Estehlaky!')}</h1>
              <p>
                {tr(
                  'تابع استهلاك الكهرباء والمياه والغاز في كل عقاراتك.',
                  'Track electricity, water and gas across your properties.',
                )}
              </p>
              <div className="perks">
                <div>
                  <HousePlus />
                  {tr('أدر أكثر من عقار', 'Manage multiple properties')}
                </div>
                <div>
                  <ChartNoAxesCombined />
                  {tr('تابع استهلاكك وميزانيتك', 'Track usage and budgets')}
                </div>
                <div>
                  <Bell />
                  {tr('استقبل تنبيهات انخفاض الرصيد', 'Get low balance alerts')}
                </div>
              </div>
              {create}
              {join}
            </section>
          ) : directory ? (
            <>
              <div className="heading">
                <h1>{t('nav.properties')}</h1>
                <div className="actions">
                  {join}
                  {create}
                </div>
              </div>
              <HouseList data={data} full />
            </>
          ) : (
            <>
              <div className="heading">
                <div>
                  <h1>
                    {first ? tr('أهلًا، ', 'Welcome, ') : tr('أهلًا بك', 'Welcome')}
                    <bdi>{first}</bdi>!
                  </h1>
                  <div className="subtitle">
                    {date(data.asOf, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </div>
                </div>
                {data.meters.some((m) =>
                  data.properties.some((h) => h.id === m.propertyId && h.canRecord),
                ) ? (
                  <Actions data={data} />
                ) : (
                  <div className="actions">
                    {join}
                    {create}
                  </div>
                )}
              </div>
              <Hero data={data} />
              <Utilities data={data} />
              <div className="columns">
                <div>
                  <HouseList data={data} />
                  <div className="new-actions">
                    <button className="addhome" onClick={() => show('create')}>
                      <Plus size={18} />
                      {t('properties.create.action')}
                    </button>
                    <button className="addhome" onClick={() => show('join')}>
                      <KeyRound size={16} />
                      {t('properties.join.action')}
                    </button>
                  </div>
                </div>
                <div className="stack">
                  <Attention data={data} />
                  <BudgetCard data={data} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <CreatePropertyDialog open={dialog === 'create'} onClose={() => show(undefined)} />
      <JoinPropertyDialog open={dialog === 'join'} onClose={() => show(undefined)} />
    </>
  );
}

function HouseList({ data, full = false }: { data: Overview; full?: boolean }) {
  const { tr, service, count, date } = useCopy();
  const labels = useRoleLabels();
  const [favorites, toggle] = useFavorites();
  const [grid, setGrid] = useState(true),
    [q, change] = useState(''),
    [filter, setFilter] = useState('all');
  const metersByHome = new Map(data.properties.map((h) => [h.id, [] as Overview['meters']]));
  for (const m of data.meters) metersByHome.get(m.propertyId)?.push(m);
  const homes = data.properties
    .filter(
      (h) =>
        (filter === 'all' ||
          filter === h.role ||
          (filter === 'favorites' && favorites.has(h.id)) ||
          (filter === 'attention' && metersByHome.get(h.id)?.some((m) => m.status !== 'ok'))) &&
        h.name.toLowerCase().includes(q.toLowerCase().trim()),
    )
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  return (
    <section className="houselist">
      {full ? (
        <div className="filters">
          <SearchBox value={q} onChange={change} placeholder={tr('ابحث باسم العقار', 'Find property')} />
          <label className="select">
            <Filter size={16} />
            <select
              aria-label={tr('تصنيف', 'Filter')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">{tr('كل الأدوار', 'All roles')}</option>
              <option value="favorites">{tr('المفضلة', 'Favorites')}</option>
              <option value="attention">{tr('تحتاج انتباهك', 'Needs attention')}</option>
              {['Owner', 'Manager', 'Tenant', 'Viewer'].map((role) => (
                <option key={role} value={role}>
                  {labels[toRole(role)]}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <button
            className="uxbtn layout"
            aria-label={grid ? tr('عرض قائمة', 'List view') : tr('عرض شبكة', 'Grid view')}
            onClick={() => setGrid(!grid)}
          >
            {grid ? <Rows3 size={18} /> : <LayoutGrid size={18} />}
          </button>
        </div>
      ) : (
        <div className="sectiontitle">
          <h2>
            {tr('عقاراتي', 'My properties')} <span className="pill">{homes.length}</span>
          </h2>
          <Link className="link" to="/homes">
            {tr('عرض الكل', 'View all')}
            <ArrowRight size={16} className="flip" />
          </Link>
        </div>
      )}
      {!homes.length && <Empty>{tr('لا توجد عقارات مطابقة', 'No matching properties')}</Empty>}
      <div className={full && grid ? 'cards grid' : 'cards'}>
        {(full ? homes : homes.slice(0, 3)).map((h) => {
          const meters = metersByHome.get(h.id)!,
            favorite = favorites.has(h.id);
          const last = meters.reduce(
            (time, m) => Math.max(time, m.observedAt ? Date.parse(m.observedAt) : 0),
            0,
          );
          return (
            <div key={h.id} className="property">
              <Link to={'/properties/' + h.id} className="property-link">
                <HouseArt art={data.properties.indexOf(h) % 3} />
                <div className="property-info">
                  <div className="property-top">
                    <strong dir="auto" title={h.name}>
                      {h.name}
                    </strong>
                    <span className={'tag ' + h.role.toLowerCase()}>{labels[toRole(h.role)]}</span>
                  </div>
                  <div className="small row">
                    {last
                      ? tr('أحدث قراءة · ', 'Latest · ') + date(new Date(last).toISOString())
                      : tr('لا توجد قراءات', 'No readings yet')}
                  </div>
                </div>
                <div className="props-meta">
                  {utilities.map((u) => {
                    const n = meters.filter((m) => m.utility === u).length;
                    return n ? (
                      <span key={u} className={'counter ' + u} aria-label={service[u] + ' ' + n}>
                        <SymbolIcon u={u} compact />
                        {n}
                      </span>
                    ) : null;
                  })}
                  <span className="counter">
                    <Users size={16} />
                    <span className="extended">{count(h.memberCount, 'members')}</span>
                    <span className="compact">{h.memberCount}</span>
                  </span>
                </div>
                <div className="prop-value">
                  <Money value={balanceOf(meters).total} />
                  <ChevronRight size={18} className="flip" />
                </div>
              </Link>
              <button
                className={'pin bare ' + (favorite ? 'pinned' : '')}
                aria-pressed={favorite}
                aria-label={tr('المفضلة', 'Favorite') + ' · ' + h.name}
                onClick={() => toggle(h.id)}
              >
                <Star size={17} fill={favorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
