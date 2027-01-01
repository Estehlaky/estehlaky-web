import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Archive, Database, ShieldCheck, TriangleAlert } from 'lucide-react';
import { request } from '@/api/client';
import { AppRole, useHasRole } from '@/auth/useRoles';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshRead } from '@/components/ui/RefreshRead';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { PasswordField, SelectField, TextField } from '@/components/ui/Fields';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { errorMessage } from '@/lib/errorMessage';
import './database.css';

const api = '/api/v1/system/database';
type Action = 'Backup' | 'Verify' | 'Integrity' | 'Statistics' | 'Restore' | 'Drop';
type Job = {
  id: string; action: Action; requested: string; finished: string | null;
  hasBackup: boolean; state: string; canCancel: boolean; requiresApproval: boolean;
};
type Overview = { database: string; allocatedBytes: number; allowDestructive: boolean; jobs: Job[] };

export function SystemDatabasePage() {
  const { t, i18n } = useTranslation();
  const l = (en: string, ar: string) => i18n.dir() === 'rtl' ? ar : en;
  const title = l('Database operations', 'صيانة قاعدة البيانات');
  useDocumentTitle(title);
  const allowed = useHasRole(AppRole.SystemAdministrator);
  const [action, setAction] = useState<Action>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const query = useQuery({
    enabled: allowed, queryKey: ['system', 'database'], gcTime: 0, staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => request<Overview>(api, { signal }),
  });
  if (!allowed) return <EmptyState icon={<ShieldCheck />} title={t('admin.notAllowed.title')} body={t('admin.notAllowed.body')} />;
  if (query.isError) return <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />;
  if (!query.data) return <ListSkeleton rows={3} />;
  const { database, allocatedBytes, jobs, allowDestructive } = query.data;
  const backups = jobs.filter(job => job.hasBackup);
  const date = (value: string) => new Date(value).toLocaleString(i18n.language);
  const labels: Record<Action, string> = {
    Backup: l('Create backup', 'إنشاء نسخة احتياطية'), Verify: l('Verify backup', 'التحقق من نسخة'),
    Integrity: l('Check integrity', 'فحص سلامة البيانات'), Statistics: l('Update statistics', 'تحديث الإحصائيات'),
    Restore: l('Restore backup', 'استعادة نسخة'), Drop: l('Delete database', 'حذف قاعدة البيانات'),
  };
  const states: Record<string, string> = {
    Pending: l('Queued', 'في الانتظار'), Completed: l('Completed', 'اكتملت'), Failed: l('Failed', 'فشلت'),
    Running: l('Running', 'قيد التنفيذ'), Cancelled: l('Cancelled', 'أُلغيت'), Expired: l('Expired', 'انتهت المهلة'),
    Recovered: l('Recovered', 'تم الاسترداد'), Denied: l('Denied', 'رُفضت'),
  };
  const destructive = action === 'Drop' || action === 'Restore';
  const button = (key: Action) => (
    <Button key={key} size="sm" variant={key === 'Drop' ? 'danger' : key === 'Backup' ? 'primary' : 'secondary'}
      disabled={busy || ((key === 'Restore' || key === 'Verify') && !backups.length)}
      onClick={() => { setAction(key); setFailed(false); setNotice(''); }}>
      {labels[key]}
    </Button>
  );
  const failure = l('Request not confirmed. Check the history before retrying.', 'تعذر تأكيد الطلب. راجع السجل قبل إعادة المحاولة.');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy) return;
    const form = new FormData(event.currentTarget);
    // Never retain credentials in component state, query keys, or the mutation cache.
    event.currentTarget.reset();
    setBusy(true);
    setFailed(false);
    try {
      await request(api + '/jobs', {
        method: 'POST', refreshOn401: false,
        body: { action, password: form.get('password'), confirmation: form.get('confirmation'), backupId: form.get('backupId') },
      });
      setAction(undefined);
      setNotice(l('Request queued. Check its status below.', 'تم تسجيل الطلب. تابع حالته في السجل.'));
    } catch { setFailed(true); }
    finally { setBusy(false); void query.refetch(); }
  }
  async function cancel(id: string) {
    setBusy(true);
    try { await request(api + '/jobs/' + id, { method: 'DELETE' }); setNotice(l('Request cancelled.', 'أُلغي الطلب.')); }
    catch { setNotice(failure); }
    finally { setBusy(false); void query.refetch(); }
  }
  return (
    <div className="stack-lg db-ops">
      <PageHeader title={title} actions={<RefreshRead query={query} />} />
      <section className="panel stack">
        <div className="section-head">
          <h2 className="row"><Database size={19} aria-hidden /><bdi>{database}</bdi></h2>
          <span className="muted">{l('Allocated', 'المساحة المخصصة')} · {(allocatedBytes / 1048576).toFixed(1)} MiB</span>
        </div>
        <p className="muted">{l('The operator processes requests separately. Pending requests expire after 30 minutes.',
          'ينفّذ مشغّل الصيانة الطلبات بشكل منفصل. تنتهي صلاحية الطلب المعلّق بعد 30 دقيقة.')}</p>
        <div className="row">{button('Backup')}{button('Verify')}{button('Integrity')}{button('Statistics')}</div>
      </section>
      {allowDestructive && (
        <section className="panel stack db-critical">
          <h2 className="row"><TriangleAlert size={18} aria-hidden />{l('Offline maintenance', 'صيانة تتطلب إيقاف الخدمة')}</h2>
          <p>{l('Requires independent server approval and a verified safety copy. Stop all API instances first.',
            'يلزم اعتماد مستقل من مشغّل السيرفر وإيقاف كل نسخ التطبيق والتحقق من نسخة أمان قبل التنفيذ.')}</p>
          <div className="row">{button('Restore')}{button('Drop')}</div>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
      <section className="panel stack">
        <h2 className="row"><Archive size={18} aria-hidden />{l('Maintenance history', 'سجل الصيانة')}</h2>
        {!jobs.length && <p className="muted">{l('No requests yet.', 'لا توجد طلبات حتى الآن.')}</p>}
        {jobs.map(j => (
          <div key={j.id} className="db-job">
            <div>
              <strong>{labels[j.action]}</strong> · <time dateTime={j.requested}>{date(j.requested)}</time>
              <div><bdi className="muted">{j.id}</bdi></div>
              {j.hasBackup && <small>{l('Verified copy available', 'توجد نسخة تم التحقق منها')}</small>}
            </div>
            <span>{j.requiresApproval && j.state === 'Pending' ? l('Awaiting approval', 'بانتظار الاعتماد') : states[j.state]}</span>
            {j.canCancel && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void cancel(j.id)}>
              {l('Cancel request', 'إلغاء الطلب')}</Button>}
          </div>
        ))}
      </section>
      <Dialog open={!!action} title={action ? labels[action] : ''} onClose={() => { if (!busy) setAction(undefined); }}>
        <form className="stack" onSubmit={submit}>
          {destructive && <p className="db-warning">{action === 'Drop'
            ? l('Approval will delete all application data and accounts.', 'سيؤدي الاعتماد إلى حذف كل بيانات التطبيق والحسابات.')
            : l('Approval will overwrite changes made after this backup.', 'سيستبدل الاعتماد التغييرات اللاحقة للنسخة المختارة.')}</p>}
          {(action === 'Verify' || action === 'Restore') && (
            <SelectField name="backupId" label={l('Verified backup', 'النسخة الاحتياطية')} required defaultValue="">
              <option value="" disabled>{l('Select a backup', 'اختر نسخة')}</option>
              {backups.map(j => <option key={j.id} value={j.id}>{date(j.finished ?? j.requested)} · {j.id.slice(-8)}</option>)}
            </SelectField>
          )}
          <TextField name="confirmation" autoComplete="off" dir="ltr" required maxLength={128}
            label={l('Type the database name', 'اكتب اسم قاعدة البيانات')} hint={database} />
          <PasswordField label={l('Current password', 'كلمة المرور الحالية')} autoComplete="current-password" name="password" required />
          {failed && <p className="field-error" role="alert">{failure}</p>}
          <DialogActions>
            <Button variant="ghost" disabled={busy} onClick={() => setAction(undefined)}>{t('common.cancel')}</Button>
            <Button type="submit" variant={destructive ? 'danger' : 'primary'} loading={busy}>{l('Submit request', 'إرسال الطلب')}</Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
