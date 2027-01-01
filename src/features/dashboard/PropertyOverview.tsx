import { MeterActivity } from './MeterActivity';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Plus, UserPlus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { usePropertyContext } from '../properties/propertyContext';
import { useMemberPage } from '../properties/queries';
import { Actions, Attention, BudgetCard, Hero, Loaded, Money, Reading, SymbolIcon, Utilities } from './Cards';
import { meterPath, utilities, useCopy, type Overview } from './overview';

export function PropertyOverview() {
  const { property } = usePropertyContext();
  const { tr, count, service } = useCopy();
  const members = useMemberPage(property.id, 1);
  const [add, setAdd] = useState(false);
  const can = (action: string) => property.actions?.includes(action);
  const root = '/properties/' + property.id;
  return (
    <Loaded propertyId={property.id} includeActivity>
      {(data) => (
        <>
          <div className="dash">
            <div className="view">
              <Actions data={data} />
              <Hero data={data} home={data.properties[0]} />
              <div className="sectiontitle">
                <h2>{tr('المرافق', 'Utilities')}</h2>
                {can('ManageMeters') && (
                  <button className="link" onClick={() => setAdd(true)}>
                    <Plus size={17} />
                    {tr('إضافة عداد', 'Add meter')}
                  </button>
                )}
              </div>
              <Utilities data={data} home={data.properties[0]} />
              <MeterActivity data={data} />
              <div className="columns">
                <div className="stack">
                  <section className="sheet">
                    <div className="sectiontitle">
                      <h2>{tr('أعضاء العقار', 'Members')}</h2>
                      {can('InviteTenantOrViewer') && (
                        <Link to={root + '/invitations'} className="link">
                          <UserPlus size={17} />
                          {tr('دعوة عضو', 'Invite member')}
                        </Link>
                      )}
                    </div>
                    <div className="people">
                      <Link className="link row" to={root + '/members'}>
                        <span className="avatars">
                          {members.data?.items.slice(0, 4).map((m) => (
                            <span key={m.userId} title={m.name}>
                              {m.name?.[0]}
                            </span>
                          ))}
                        </span>
                        {count(property.memberCount, 'members')}
                      </Link>
                      {can('ReadChat') && (
                        <Link className="uxbtn" to={root + '/chat'}>
                          <MessageCircle size={17} />
                          {tr('المحادثة', 'Chat')}
                        </Link>
                      )}
                    </div>
                  </section>
                  <Activity data={data} />
                </div>
                <div className="stack">
                  <BudgetCard data={data} />
                  <Attention data={data} />
                </div>
              </div>
            </div>
          </div>
          <Dialog open={add} onClose={() => setAdd(false)} title={tr('اختر المرفق', 'Choose utility')}>
            <div className="dash">
              {utilities.map((u) => (
                <Link key={u} to={root + '/' + u} state={{ addMeter: true }} className="event">
                  <SymbolIcon u={u} />
                  {service[u]}
                </Link>
              ))}
            </div>
          </Dialog>
        </>
      )}
    </Loaded>
  );
}
function Activity({ data }: { data: Overview }) {
  const { date, tr } = useCopy();
  const recent = data.meters
    .flatMap((m) => [
      { m, at: m.observedAt, kind: 'reading' },
      { m, at: m.lastRechargeAt, kind: 'charge' },
    ])
    .filter((e) => e.at)
    .sort((a, b) => Date.parse(b.at!) - Date.parse(a.at!))
    .slice(0, 5);
  return (
    <section className="sheet">
      <h2>{tr('آخر سجلات العدادات', 'Latest meter entries')}</h2>
      {!recent.length && <p>{tr('لا توجد سجلات بعد', 'No entries yet')}</p>}
      {recent.map(({ m, kind, at }) => (
        <Link
          key={m.id + kind}
          to={meterPath(m) + (kind === 'reading' ? '/readings' : '/recharges')}
          className="event"
        >
          <SymbolIcon u={m.utility} />
          <div className="grow">
            <strong>
              {kind === 'reading' ? tr('قراءة', 'Reading') : tr('شحنة', 'Recharge')} · {m.label}
            </strong>
            <small>{date(at!)}</small>
          </div>
          <strong>
            {kind === 'charge' ? (
              <Money value={m.lastRecharge} />
            ) : m.unit === 'Egp' ? (
              <Money value={m.reading} />
            ) : (
              <Reading m={{ ...m, balance: null }} />
            )}
          </strong>
        </Link>
      ))}
    </section>
  );
}
