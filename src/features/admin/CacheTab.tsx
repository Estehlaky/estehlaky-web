import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { request } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { RefreshRead } from '@/components/ui/RefreshRead';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { errorMessage } from '@/lib/errorMessage';

type Snapshot = {
  areas?: { name: string; requests: number; reuses: number; fills: number; invalidations: number }[];
  memory?: { managedBytes: number; memoryLoadBytes: number; highMemoryLoadThresholdBytes: number };
  enabled: boolean;
  redisConfigured: boolean;
  redisEnabled: boolean;
  signalRRedisConfigured: boolean;
  totals: {
    since: string; requests: number; fills: number; reuses: number;
    redisHits: number; redisMisses: number; redisFailures: number; redisBypasses: number;
    responses: number; notModified: number; jsonBytesAvoided: number;
    sqlCommands: number; sqlTotalMs: number; indexHits: number; indexMisses: number;
  };
};

export function CacheTab() {
  const { t, i18n } = useTranslation();
  const label = (en: string, ar: string) => i18n.dir() === 'rtl' ? ar : en;
  const query = useQuery({
    queryKey: ['admin', 'cache'],
    queryFn: ({ signal }) => request<Snapshot>('/api/v1/admin/cache', { signal }),
    gcTime: 0,
    refetchOnMount: 'always',
  });
  const { ask, confirmation } = useConfirmation();
  const invalidation = useMutation({
    mutationFn: (area: string) => request<void>(`/api/v1/admin/cache/${encodeURIComponent(area)}/invalidate`, {
      method: 'POST', refreshOn401: false,
    }),
    onSuccess: async () => { await query.refetch(); },
  });
  if (query.isPending) return <ListSkeleton rows={3} />;
  if (query.isError) return <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />;
  const { enabled, redisConfigured, redisEnabled, signalRRedisConfigured, totals: s, areas, memory } = query.data;
  const names: Record<string, string> = {
    Tariffs: label('Tariffs', 'التعريفات'), Summary: label('Summary', 'ملخص الاستهلاك'),
    Advice: label('Recommendations', 'التوصيات'), Budgets: label('Budgets', 'الميزانيات'),
    Properties: label('Properties', 'العقارات'), Meters: label('Meters', 'العدادات'),
    DashboardHistory: label('Dashboard history', 'سجل لوحة المتابعة'),
    HistoricalSummary: label('Past summaries', 'الملخصات السابقة'),
    BudgetHistory: label('Budget history', 'سجل الميزانيات'),
  };
  const refresh = label('Expire cache', 'إنهاء صلاحية الكاش');
  const expire = (name: string) => ask({
    title: refresh + ' · ' + (names[name] ?? name),
    description: label(
      'This affects all users of this section. The next read rebuilds its cached data. Saved records stay intact.',
      'الإجراء يخص كل مستخدمي القسم. الطلب التالي هيعيد بناء البيانات المؤقتة. السجلات المحفوظة هتفضل زي ما هي.',
    ),
    tone: 'primary', confirmLabel: refresh, onConfirm: () => invalidation.mutate(name),
  });
  const fmt = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const pct = (n: number, total: number) =>
    total ? new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 1 }).format(n / total) : '—';
  const rows = [
    [label('Version index hits / misses', 'نتائج فهرس الإصدارات الموجودة / المفقودة'),
      fmt.format(s.indexHits) + ' / ' + fmt.format(s.indexMisses)],
    [label('Data cache', 'تخزين البيانات'), enabled ? label('Enabled', 'مفعّل') : label('Disabled', 'معطّل')],
    [label('Requests', 'طلبات الكاش'), fmt.format(s.requests)],
    [label('Reused, including shared fills', 'إعادة الاستخدام، بما فيها الطلبات المشتركة'), pct(s.reuses, s.requests)],
    [label('Cache fills started', 'مرات بدء بناء البيانات'), fmt.format(s.fills)],
    [label('Redis master switch', 'المفتاح العام لـ Redis'), redisEnabled ? label('On', 'مفعّل') : label('Off', 'متوقف')],
    [label('Redis cache (L2)', 'كاش Redis المشترك'), redisConfigured ? label('Enabled', 'مفعّل') : label('Off', 'متوقف')],
    [label('SignalR backplane', 'ربط خوادم SignalR عبر Redis'), signalRRedisConfigured ? label('Enabled', 'مفعّل') : label('Off', 'متوقف')],
    [label('Redis hit rate', 'نسبة العثور على البيانات في Redis'), pct(s.redisHits, s.redisHits + s.redisMisses)],
    [label('Redis hits / misses', 'نتائج Redis الموجودة / المفقودة'), fmt.format(s.redisHits) + ' / ' + fmt.format(s.redisMisses)],
    [label('Redis failures / bypasses', 'أخطاء Redis / مرات التجاوز'), fmt.format(s.redisFailures) + ' / ' + fmt.format(s.redisBypasses)],
    [label('HTTP 304 / eligible responses', 'ردود 304 / الردود المؤهلة'), fmt.format(s.notModified) + ' / ' + fmt.format(s.responses)],
    [label('JSON bytes avoided before compression', 'حجم JSON الموفر قبل الضغط بالبايت'), fmt.format(s.jsonBytesAvoided)],
    [label('Successful EF commands', 'أوامر EF الناجحة'), fmt.format(s.sqlCommands)],
    [label('Mean command time (ms)', 'متوسط زمن الأمر بالمللي ثانية'), s.sqlCommands ? fmt.format(s.sqlTotalMs / s.sqlCommands) : '—'],
  ];
  if (memory) rows.push(
    [label('Managed memory (MiB)', 'ذاكرة التطبيق المُدارة (MiB)'), fmt.format(memory.managedBytes / 1048576)],
    [label('Memory load relative to the GC threshold', 'حمل الذاكرة نسبة إلى حد ضغط الذاكرة عند آخر جمع'),
      pct(memory.memoryLoadBytes, memory.highMemoryLoadThresholdBytes)],
  );
  return (
    <section className="stack">
      <div className="section-head">
        <div>
          <h2>{label('Cache performance', 'أداء الكاش')}</h2>
          <p className="muted">
            {label('This API instance since ', 'نسخة الخادم الحالية منذ ')}
            <time dateTime={s.since}>{new Date(s.since).toLocaleString(i18n.language)}</time>
          </p>
        </div>
        <RefreshRead query={query} />
      </div>
      <dl className="panel stack">
        {rows.map(([name, value]) => (
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }} key={name}>
            <dt>{name}</dt>
            <dd style={{ margin: 0 }}><strong><bdi>{value}</bdi></strong></dd>
          </div>
        ))}
      </dl>
      <small className="muted">{label(
        'SQL totals include background work. Redis configuration alone does not confirm connectivity.',
        'تشمل أوامر SQL مهام الخلفية. إعداد Redis وحده لا يؤكد الاتصال.',
      )}</small>
      {!!areas?.length && <>
        <h3>{label('Cache by section', 'الكاش حسب القسم')}</h3>
        {invalidation.isError && <p role="alert">{errorMessage(invalidation.error, t)}</p>}
        {invalidation.isSuccess && <small role="status">
          {names[invalidation.variables] ?? invalidation.variables} · {label('Cache expired', 'تم إنهاء صلاحية الكاش')}
        </small>}
        <div className="panel stack">
          {areas.map(a => (
            <div key={a.name} className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div>
                <strong>{names[a.name] ?? a.name}</strong>
                <div className="muted"><small>
                  {label('Requests', 'طلبات')} {fmt.format(a.requests)} · {label('Reused', 'إعادة استخدام')} {pct(a.reuses, a.requests)}
                  {' · '}{label('Fills', 'بناء')} {fmt.format(a.fills)} · {label('Invalidations', 'إبطال')} {fmt.format(a.invalidations)}
                </small></div>
              </div>
              {enabled && <Button size="sm" variant="secondary"
                aria-label={refresh + ' · ' + (names[a.name] ?? a.name)}
                disabled={invalidation.isPending} loading={invalidation.isPending && invalidation.variables === a.name}
                onClick={() => expire(a.name)}>{refresh}</Button>}
            </div>
          ))}
        </div>
        {confirmation}
      </>}
    </section>
  );
}
