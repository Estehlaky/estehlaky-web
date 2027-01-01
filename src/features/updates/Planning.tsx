import { RefreshRead } from '@/components/ui/RefreshRead';
import { canDisplay, reportPolicy } from '@/api/readPolicy';
import { useAccess } from '../properties/chat';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { Trash2, Wallet } from 'lucide-react';
import { planning, type Advice, type Report } from '@/api/planning';
import { Button } from '@/components/ui/Button';
import { CheckField, TextField } from '@/components/ui/Fields';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/layout/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFormat } from '@/hooks/useFormat';
import { useAction, useScopes, useText } from './hooks';
import { monthLimit, withinLimit } from './helpers';
import { Pending, Resource } from './Shared';
import './updates.css';

const categories = ['Total', 'Electricity', 'Water', 'Gas'];
const levels = [50, 75, 90, 100];
function useCategory() {
  const l = useText();
  return (name: string) => l(name, ['الإجمالي', 'الكهرباء', 'المياه', 'الغاز'][categories.indexOf(name)] ?? name);
}
function useValue() {
  const fmt = useFormat();
  return (v: number | null, suffix = '') => (v == null ? '—' : fmt.number(Number(v)) + suffix);
}
export function Planning() {
  const l = useText();
  const title = l('Planning', 'التخطيط');
  useDocumentTitle(title);
  const [params, setParams] = useSearchParams();
  const requested = params.get('resource') || undefined;
  const scopes = useScopes(true, requested);
  const now = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(now);
  const selected = scopes.data?.selected;
  const meter = selected && selected.utility !== 'Property';
  const id = selected?.id;
  const access = useAccess(selected?.propertyId ?? '');
  if (!scopes.data || scopes.isError) return (
    <div className="updates">
      <Pending query={scopes} />
      {requested && scopes.isError && <Link to="/planning">{l('Reset selection', 'إعادة التحديد')}</Link>}
    </div>
  );
  if (id && !access.isSuccess) return <Pending query={access} />;
  return (
    <div className="updates">
      <PageHeader
        title={title}
        description={l(
          'Compare consumption and plan personal monthly spending.',
          'قارن الاستهلاك وخطط لميزانيتك الشهرية الشخصية.',
        )}
      />
      {!id ? (
        <EmptyState
          icon={<Wallet />}
          title={l('Start with a property', 'ابدأ بإضافة عقار')}
          body={l('Add a property to create a monthly budget.', 'أضف عقاراً لإنشاء ميزانية شهرية.')}
          actions={<Link to="/properties">{l('Properties', 'العقارات')}</Link>}
        />
      ) : (
        <>
          <div className="panel up-grid">
            <Resource data={scopes.data} id={id} choose={(resource) => setParams({ resource })} />
            <TextField
              type="month"
              label={l('Budget month · UTC', 'شهر الميزانية · UTC')}
              value={month}
              min="1900-01"
              max={monthLimit(now)}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
          {meter ? (
            access.data?.actions.includes('ViewRecommendations') ? (
              <Recommendations id={id} />
            ) : (
              <p>{l('Recommendations are disabled for this membership.', 'التوصيات غير متاحة لهذه العضوية.')}</p>
            )
          ) : (
            <p className="muted">
              {l(
                'Choose a meter for current recommendations. Property budgets combine all meters.',
                'اختر عداداً لعرض التوصيات الحالية. ميزانية العقار تجمع كل العدادات.',
              )}
            </p>
          )}
          {month && month >= '1900-01' && month <= monthLimit(now) && (
            <Budgets
              editable={!!access.data?.actions.includes('ManageBudget')}
              id={id}
              meter={!!meter}
              month={month}
              now={now}
              key={id + month}
            />
          )}
        </>
      )}
    </div>
  );
}

function Budgets({
  editable,
  id,
  meter,
  month,
  now,
}: {
  editable: boolean;
  id: string;
  meter: boolean;
  month: string;
  now: string;
}) {
  const l = useText();
  const { ask, confirmation } = useConfirmation();
  const category = useCategory();
  const action = useAction();
  const toast = useToast();
  const history = useQuery({
    queryKey: ['budgets', id, month],
    queryFn: ({ signal }) => planning.history(id, month, signal),
    ...reportPolicy(month < now),
  });
  if (!history.data || !canDisplay(history)) return <Pending query={history} />;
  const row = history.data.find((r) => r.month === month + '-01');
  const limit = (name: string) => row?.results.find((x) => x.category === name)?.limit ?? '';
  const keys = ['budgets', 'advice', 'properties'];
  return (
    <>
      {confirmation}
      {editable && month >= now && (
        <form
          className="panel up-form"
          key={JSON.stringify([row?.thresholds, row?.results.map((r) => r.limit)])}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const amount = Number(f.get('amount'));
            const [electricity, water, gas] = categories.slice(1).map((k) => (f.get(k) ? Number(f.get(k)) : null));
            if (!withinLimit(amount, [electricity, water, gas]))
              return toast.error(l('Allocations exceed the monthly limit.', 'التوزيع يتجاوز الحد الشهري.'));
            const body = { amount, electricity, water, gas, thresholds: f.getAll('level').map(Number) };
            action.mutate({
              run: () => planning.save(id, month, body),
              keys,
              success: l('Budget saved', 'تم حفظ الميزانية'),
            });
          }}
        >
          <h2>{meter ? l('Meter budget', 'ميزانية العداد') : l('Property budget', 'ميزانية العقار')}</h2>
          <TextField
            name="amount"
            label={l('Monthly limit · EGP', 'الحد الشهري · جنيه')}
            type="number"
            required
            min="0.01"
            max="1000000000"
            step="0.01"
            defaultValue={limit('Total')}
          />
          {!meter && (
            <>
              <p className="muted">
                {l('Optional utility allocations share this limit.', 'يمكنك توزيع هذا الحد على المرافق اختيارياً.')}
              </p>
              <div className="up-grid">
                {categories.slice(1).map((k) => (
                  <TextField
                    key={k}
                    name={k}
                    label={category(k)}
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={limit(k)}
                  />
                ))}
              </div>
            </>
          )}
          <fieldset className="up-levels">
            <legend>{l('Notify me at', 'تنبيهي عند')}</legend>
            {levels.map((n) => (
              <CheckField
                key={n}
                label={n + '%'}
                name="level"
                value={n}
                defaultChecked={!row || row.thresholds.includes(n)}
              />
            ))}
          </fieldset>
          <div className="row">
            <Button type="submit" loading={action.isPending}>
              {l('Save budget', 'حفظ الميزانية')}
            </Button>
            {row && (
              <Button
                variant="ghost"
                disabled={action.isPending}
                onClick={() => ask({
                  icon: Trash2,
                  title: l('Delete this budget?', 'حذف الميزانية؟'),
                  description: l('This removes the spending limit and its alerts for this month.',
                    'سيُحذف حد الإنفاق والتنبيهات المرتبطة به لهذا الشهر.'),
                  children: <div className="decision-summary"><bdi>{month}</bdi></div>,
                  confirmLabel: l('Delete budget', 'حذف الميزانية'),
                  onConfirm: () => action.mutate({
                    run: () => planning.remove(id, month),
                    keys,
                    success: l('Budget deleted', 'تم حذف الميزانية'),
                  }),
                })}
              >
                {l('Delete budget', 'حذف الميزانية')}
              </Button>
            )}
          </div>
        </form>
      )}
      <div className="up-bar">
        <h2>
          {l('Six months through ', 'ستة أشهر حتى ')}
          {month}
        </h2>
        <RefreshRead query={history} />
      </div>
      {!history.data.length && (
        <p className="panel">{l('No budgets in this period.', 'لا توجد ميزانيات في هذه الفترة.')}</p>
      )}
      {history.data.map((report) => (
        <Performance key={report.month} report={report} />
      ))}
      <small className="muted">
        {l(
          'A dash indicates insufficient data. Month-end estimates assume current spending continues.',
          'الشرطة تعني عدم كفاية البيانات. التوقعات تفترض استمرار معدل الإنفاق الحالي.',
        )}
      </small>
    </>
  );
}

function Performance({ report }: { report: Report }) {
  const l = useText();
  const category = useCategory();
  const value = useValue();
  const states: Record<string, string> = {
    AtLimit: 'عند الحد',
    AtRisk: 'معرض للتجاوز',
    Over: 'تجاوز الحد',
    Under: 'تحت الحد',
    Planned: 'مخطط',
    Incomplete: 'بيانات ناقصة',
  };
  return (
    <article className="panel">
      <h3>
        {report.month.slice(0, 7)} · {l('EGP', 'جنيه')}
      </h3>
      {report.results.map((r) => (
        <div className="up-result" key={r.category}>
          <div className="up-bar">
            <strong>
              {category(r.category)} · {l(r.status, states[r.status] ?? r.status)}
            </strong>
            <span>
              {value(r.spent)} / {value(r.limit)} · {value(r.percent, '%')}
            </span>
          </div>
          {r.percent != null && (
            <progress
              aria-label={category(r.category)}
              max={100}
              value={Math.min(100, r.percent)}
              data-high={r.percent >= 90}
            />
          )}
          <small className="muted">
            {l('Remaining', 'المتبقي')} {value(r.remaining)} · {l('Month-end estimate', 'توقع نهاية الشهر')}{' '}
            {value(r.projected)}
          </small>
        </div>
      ))}
    </article>
  );
}

function Recommendations({ id }: { id: string }) {
  const { i18n } = useTranslation();
  const l = useText();
  const category = useCategory();
  const value = useValue();
  const data = useQuery({
    queryKey: ['advice', id, i18n.language],
    queryFn: ({ signal }) => planning.advice(id, signal),
    ...reportPolicy(false),
  });
  if (!data.data || !canDisplay(data)) return <Pending query={data} />;
  const a: Advice = data.data;
  const egp = l(' EGP', ' جنيه');
  return (
    <section className="panel">
      <div className="up-bar">
        <h2>{l('This month', 'هذا الشهر')} · {category(a.utility)} · {a.label}</h2>
        <RefreshRead query={data} />
      </div>
      <div className="up-grid up-stats">
        <div>
          {l('Efficiency', 'الكفاءة')}
          <strong>{value(a.efficiencyScore, ' / 100')}</strong>
        </div>
        <div>
          {l('Balance left', 'الرصيد المتبقي')}
          <strong>{value(a.daysLeft, l(' days', ' أيام'))}</strong>
        </div>
        <div>
          {l('Projected cost', 'التكلفة المتوقعة')}
          <strong>{value(a.current.projection, egp)}</strong>
        </div>
      </div>
      <small className="muted">
        {l(
          '50 matches your previous daily average. Lower usage scores higher. A dash means there is no reliable estimate.',
          '٥٠ يطابق متوسطك اليومي السابق. انخفاض الاستهلاك يرفع الدرجة. الشرطة تعني عدم توفر تقدير موثوق.',
        )}
      </small>
      {a.current.through && (
        <p>
          {l('Through', 'حتى')} {a.current.through.slice(0, 10)} · {value(a.current.usage, ' ' + a.unit)} ·{' '}
          {value(a.current.cost, egp)}
        </p>
      )}
      <h3>{l('Personal recommendations', 'توصياتك الشخصية')}</h3>
      <ul className="up-tips">
        {i18n.language === 'en' ? (
          a.recommendations.map((t) => <li key={t}>{t}</li>)
        ) : (
          <>
            {a.daysLeft != null && <li>خطط للشحن خلال {value(a.daysLeft)} يوم تقريباً.</li>}
            {a.changePercent != null && (
              <li>
                التغيّر في متوسط الاستهلاك اليومي <bdi>{value(a.changePercent, '%')}</bdi>.
              </li>
            )}
            {a.dailyTarget != null && (
              <li>استهدف {value(a.dailyTarget, ' ' + a.unit)} يومياً لتخفيض المتوسط بنسبة ١٠٪.</li>
            )}
            {a.dailySpendingTargetEgp != null && (
              <li>حاول ألا تتجاوز {value(a.dailySpendingTargetEgp, egp)} يومياً.</li>
            )}
            {a.efficiencyScore == null && (
              <li>سجّل القراءات في بداية الشهر ونهايته وحدّث القراءة خلال ثلاثة أيام لتحسين التقديرات.</li>
            )}
          </>
        )}
      </ul>
      {a.nextTier && (
        <div className="up-note">
          {l('Until the next tier', 'حتى الشريحة التالية')} {value(a.nextTier.unitsLeft, ' ' + a.unit)} ·{' '}
          {l('Cut projected usage by', 'خفض الاستهلاك المتوقع بمقدار')}{' '}
          {value(a.nextTier.unitsToCut, ' ' + a.unit)} · {l('Potential savings', 'التوفير المحتمل')}{' '}
          {value(a.nextTier.potentialSavingsEgp, egp)}
        </div>
      )}
      <h3>{l('Previous months', 'الشهور السابقة')}</h3>
      {a.previousMonths.map((m) => (
        <div key={m.month} className="up-bar">
          <bdi>{m.month.slice(0, 7)}</bdi>
          <span>
            {value(m.usage, ' ' + a.unit)} · {value(m.cost, egp)}
          </span>
        </div>
      ))}
      {!!a.appliances.length && (
        <>
          <h3>{l('Estimated appliance use', 'الاستهلاك التقديري للأجهزة')}</h3>
          {a.appliances.map((x) => (
            <div key={x.id} className="up-bar">
              <span>{x.name}</span>
              <strong>
                {value(x.estimatedKwh, l(' kWh/month', ' ك.و.س/شهر'))}{' '}
                {x.review && l('· Review usage', '· راجع الاستهلاك')}
              </strong>
            </div>
          ))}
          <small className="muted">
            {l(
              'Based on your appliance estimates. Power in watts alone cannot determine consumption.',
              'حسب تقديراتك للأجهزة. القدرة بالواط وحدها لا تكفي لحساب الاستهلاك.',
            )}
          </small>
        </>
      )}
    </section>
  );
}
