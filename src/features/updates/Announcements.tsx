import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { CalendarClock, CalendarX2, Send, Trash2 } from 'lucide-react';
import { announcements, type Copy, type Recipient } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Fields';
import { useToast } from '@/components/ui/Toast';
import { useDebounced } from '@/hooks/useDebounced';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { useFormat } from '@/hooks/useFormat';
import { useAction, useText } from './hooks';
import { internalLink } from './helpers';
import { Pager, Pending } from './Shared';

export function Announcements({ admin, history }: { admin: boolean; history: boolean }) {
  return history ? <History admin={admin} /> : <Composer admin={admin} />;
}
const blank: Copy = { title: '', body: '', arabicTitle: '', arabicBody: '' };
function Composer({ admin }: { admin: boolean }) {
  const api = announcements(admin);
  const l = useText();
  const toast = useToast();
  const navigate = useNavigate();
  const key = useIdempotencyKey();
  const { ask, confirmation } = useConfirmation();
  const action = useAction();
  const [mode, setMode] = useState('users');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim(), 400);
  const [people, setPeople] = useState<Recipient[]>([]);
  const [template, choose] = useState('');
  const [name, setName] = useState('');
  const [copy, setCopy] = useState(blank);
  const templates = useQuery({ queryKey: ['templates', admin], queryFn: api.templates });
  const matches = useQuery({
    queryKey: ['recipients', admin, search.trim()],
    queryFn: ({ signal }) => api.recipients(term, signal),
    enabled: mode === 'users' && term === search.trim() && term.length >= 2,
    retry: false,
    gcTime: 0,
  });
  function content() {
    const { title, body, arabicTitle, arabicBody } = copy;
    if (!title.trim() || !body.trim() || Boolean(arabicTitle?.trim()) !== Boolean(arabicBody?.trim())) {
      toast.error(l('Provide a title and message for each language used.', 'أدخل العنوان والرسالة لكل لغة مستخدمة.'));
      return null;
    }
    return {
      title: title.trim(),
      body: body.trim(),
      arabicTitle: arabicTitle?.trim() || null,
      arabicBody: arabicBody?.trim() || null,
    };
  }
  return (
    <form
      className="panel up-form"
      onSubmit={(e) => {
        e.preventDefault();
        const text = content();
        if (!text) return;
        const form = new FormData(e.currentTarget);
        const field = (k: string) => String(form.get(k) ?? '').trim();
        const link = field('link') || null;
        if (link && (!internalLink(link) || !/^\/(?!\/)[a-zA-Z0-9/_#.?=&-]{0,250}$/.test(link)))
          return toast.error(l('Use a local app path such as /planning.', 'استخدم مساراً داخلياً مثل /planning.'));
        const time = field('when');
        if (time && !(Date.parse(time) > Date.now()))
          return toast.error(l('Choose a future time.', 'اختر وقتاً في المستقبل.'));
        if (mode === 'users' && !people.length)
          return toast.error(l('Choose at least one account.', 'اختر حساباً واحداً على الأقل.'));
        const audience =
          mode === 'role'
            ? { role: field('role') }
            : mode === 'meter'
              ? { meterType: field('utility') }
              : mode === 'all'
                ? { allUsers: true }
                : { userIds: people.map((p) => p.id) };
        const payload = {
          ...text,
          ...audience,
          priority: field('priority'),
          link,
          scheduledAt: time ? new Date(time).toISOString() : null,
        };
        const target =
          mode === 'all'
            ? l('ALL active accounts', 'جميع الحسابات النشطة')
            : mode === 'users'
              ? people.map((x) => x.fullName || x.id).join(', ')
              : field('role') || field('utility');
        ask({
          icon: time ? CalendarClock : Send,
          tone: 'primary',
          title: time ? l('Schedule announcement?', 'جدولة الإعلان؟') : l('Send announcement now?', 'إرسال الإعلان الآن؟'),
          description: time
            ? l('Review the audience and local send time.', 'راجع المستلمين وموعد الإرسال بالتوقيت المحلي.')
            : l('Check who will receive this announcement.', 'راجع المستلمين قبل الإرسال.'),
          children: (
            <div className="decision-summary">
              <strong><bdi>{text.title}</bdi></strong>
              <div>{l('To', 'إلى')} · <bdi>{target}</bdi></div>
              {time && <time dateTime={time}>{new Date(time).toLocaleString(l('en', 'ar'))}</time>}
            </div>
          ),
          confirmLabel: time ? l('Schedule', 'جدولة') : l('Send now', 'إرسال الآن'),
          onConfirm: () => {
            if (time && Date.parse(time) <= Date.now())
              return toast.error(l('Choose a future time.', 'اختر وقتاً في المستقبل.'));
            const requestId = key.keyFor(payload);
            action.mutate({
              run: () => api.send({ ...payload, requestId }),
              keys: ['campaigns', 'inbox'],
              success: time ? l('Scheduled', 'تمت الجدولة') : l('Queued for delivery', 'تمت إضافة الرسالة للإرسال'),
              done: () => {
                key.done();
                navigate('/notifications/history');
              },
            });
          },
        });
      }}
    >
      {confirmation}
      <h2>{l('New announcement', 'إعلان جديد')}</h2>
      <SelectField label={l('Audience', 'المستلمون')} value={mode} onChange={(e) => setMode(e.target.value)}>
        <option value="users">{l('Selected accounts', 'حسابات محددة')}</option>
        <option value="role">{l('Application role', 'دور في النظام')}</option>
        <option value="meter">{l('Members by meter type', 'الأعضاء حسب نوع العداد')}</option>
        <option value="all">
          {l('All active accounts including admins', 'جميع الحسابات النشطة بما فيها المسؤولون')}
        </option>
      </SelectField>
      {mode === 'users' && (
        <>
          <TextField
            type="search"
            label={l('Find a recipient', 'البحث عن مستلم')}
            hint={l(
              'Name, exact email or ID · up to 500 recipients',
              'الاسم أو البريد الكامل أو المعرّف · حتى 500 مستلم',
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {term.length >= 2 &&
            term === search.trim() &&
            (!matches.data ? (
              <Pending query={matches} />
            ) : (
              <div className="row">
                {!matches.data.items.length && l('No accounts found', 'لا توجد حسابات')}
                {matches.data.items.map((p) => (
                  <Button
                    key={p.id}
                    variant="secondary"
                    disabled={people.length >= 500 || people.some((x) => x.id === p.id)}
                    onClick={() => {
                      setPeople([...people, p]);
                      setSearch('');
                    }}
                  >
                    {p.fullName} · {p.id.slice(-8)}
                  </Button>
                ))}
              </div>
            ))}
          <div className="row">
            {people.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant="secondary"
                onClick={() => setPeople(people.filter((x) => x.id !== p.id))}
              >
                {p.fullName || p.id} · {p.id.slice(-8)} ×
              </Button>
            ))}
          </div>
        </>
      )}
      {mode === 'role' && (
        <TextField
          label={l('Role name', 'اسم الدور')}
          required
          maxLength={128}
          name="role"
          placeholder="NotificationSender"
        />
      )}
      {mode === 'meter' && (
        <SelectField name="utility" label={l('Meter type', 'نوع العداد')}>
          <option value="Electricity">{l('Electricity', 'كهرباء')}</option>
          <option value="Water">{l('Water', 'مياه')}</option>
          <option value="Gas">{l('Gas', 'غاز')}</option>
        </SelectField>
      )}
      <hr />
      {templates.error ? (
        <Pending query={templates} />
      ) : (
        <SelectField
          label={l('Shared templates', 'القوالب المشتركة')}
          value={template}
          onChange={(e) => {
            choose(e.target.value);
            const found = templates.data?.find((x) => x.id === e.target.value);
            if (found)
              setCopy({
                title: found.title,
                body: found.body,
                arabicTitle: found.arabicTitle,
                arabicBody: found.arabicBody,
              });
          }}
        >
          <option value="">{l('Choose a template', 'اختر قالباً')}</option>
          {templates.data?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </SelectField>
      )}
      <div className="up-grid">
        <TextField
          required
          label={l('Default title', 'العنوان الأساسي')}
          dir="auto"
          value={copy.title}
          onChange={(e) => setCopy({ ...copy, title: e.target.value })}
          maxLength={120}
        />
        <TextField
          label={l('Arabic title (optional)', 'العنوان بالعربية (اختياري)')}
          dir="rtl"
          value={copy.arabicTitle ?? ''}
          onChange={(e) => setCopy({ ...copy, arabicTitle: e.target.value })}
          maxLength={120}
        />
        <TextAreaField
          required
          label={l('Default message', 'الرسالة الأساسية')}
          dir="auto"
          value={copy.body}
          onChange={(e) => setCopy({ ...copy, body: e.target.value })}
          maxLength={1500}
          rows={4}
        />
        <TextAreaField
          label={l('Arabic message', 'الرسالة بالعربية')}
          dir="rtl"
          value={copy.arabicBody ?? ''}
          onChange={(e) => setCopy({ ...copy, arabicBody: e.target.value })}
          maxLength={1500}
          rows={4}
        />
      </div>
      {admin && (
        <div className="row">
          <TextField
            label={l('Template name', 'اسم القالب')}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            variant="secondary"
            disabled={action.isPending || !name.trim()}
            onClick={() => {
              const text = content();
              if (text)
                action.mutate({
                  run: () => api.store({ ...text, name: name.trim() }),
                  keys: ['templates'],
                  success: l('Template saved', 'تم حفظ القالب'),
                  done: () => setName(''),
                });
            }}
          >
            {l('Save as template', 'حفظ كقالب')}
          </Button>
          {template && (
            <Button
              variant="ghost"
              disabled={action.isPending}
              onClick={() => ask({
                icon: Trash2,
                title: l('Delete shared template?', 'حذف القالب المشترك؟'),
                description: l('Other senders will no longer be able to use it.', 'لن يتمكن المرسلون الآخرون من استخدام هذا القالب.'),
                confirmLabel: l('Delete template', 'حذف القالب'),
                onConfirm: () => action.mutate({ run: () => api.remove(template), keys: ['templates'], done: () => choose('') }),
              })}
            >
              {l('Delete template', 'حذف القالب')}
            </Button>
          )}
        </div>
      )}
      <div className="up-grid">
        <SelectField label={l('Priority', 'الأولوية')} name="priority">
          {['Normal', 'Medium', 'High', 'Critical'].map((v, i) => (
            <option key={v} value={v}>
              {l(v, ['عادية', 'متوسطة', 'عالية', 'حرجة'][i])}
            </option>
          ))}
        </SelectField>
        <TextField
          type="datetime-local"
          name="when"
          label={l('Local time · blank to send now', 'التوقيت المحلي · اتركه فارغاً للإرسال الآن')}
        />
      </div>
      <TextField
        name="link"
        label={l('App link (optional)', 'رابط داخل التطبيق (اختياري)')}
        placeholder="/planning"
        dir="ltr"
        maxLength={251}
      />
      <div className="row">
        <Button type="submit" icon={<Send size={16} />} loading={action.isPending}>
          {l('Review and send', 'مراجعة وإرسال')}
        </Button>
        {admin && (
          <Link to="/admin/roles">
            {l('Manage NotificationSender members', 'إدارة أعضاء دور NotificationSender')}
          </Link>
        )}
      </div>
    </form>
  );
}

function History({ admin }: { admin: boolean }) {
  const l = useText();
  const fmt = useFormat();
  const { ask, confirmation } = useConfirmation();
  const action = useAction();
  const [page, set] = useState(1);
  const api = announcements(admin);
  const history = useQuery({
    queryKey: ['campaigns', admin, page],
    queryFn: () => api.history(page),
    refetchInterval: 30000,
  });
  if (!history.data) return <Pending query={history} />;
  return (
    <>
      {confirmation}
      <div className="up-bar">
        <h2>{admin ? l('All announcements', 'كل الإعلانات') : l('My announcements', 'إعلاناتي')}</h2>
        <Button variant="secondary" onClick={() => void history.refetch()}>
          {l('Refresh', 'تحديث')}
        </Button>
      </div>
      {!history.data.length && <p>{l('No announcements yet.', 'لا توجد إعلانات بعد.')}</p>}
      {history.data.map((r) => (
        <article className="panel" key={r.id}>
          <div className="up-bar">
            <h2 dir="auto">{r.title}</h2>
            <span>
              {r.state === 'Scheduled'
                ? l('Scheduled', 'مجدول')
                : r.state === 'Sent'
                  ? l('Sent', 'أُرسل')
                  : r.state === 'Cancelled'
                    ? l('Cancelled', 'ملغى')
                    : r.state}{' '}
              · {fmt.dateTime(r.sentAt || r.scheduledAt)}
            </span>
          </div>
          <p>
            {l('Read', 'مقروء')} {r.read} / {r.recipients} ({r.readPercent}%) · {l('Push accepted', 'إشعارات مقبولة')}{' '}
            {r.pushSent} · {l('Failed', 'فشلت')} {r.pushFailed}
          </p>
          {r.state === 'Scheduled' && (
            <div>
              <Button
                size="sm"
                variant="danger"
                disabled={action.isPending}
                onClick={() => ask({
                  icon: CalendarX2,
                  title: l('Cancel scheduled announcement?', 'إلغاء الإعلان المجدول؟'),
                  description: l('The announcement will not be sent.', 'لن يُرسل هذا الإعلان إلى المستلمين.'),
                  children: <div className="decision-summary"><bdi>{r.title}</bdi></div>,
                  confirmLabel: l('Cancel send', 'إلغاء الإرسال'),
                  cancelLabel: l('Keep scheduled', 'إبقاء الجدولة'),
                  onConfirm: () => action.mutate({ run: () => api.cancel(r.id), keys: ['campaigns'] }),
                })}
              >
                {l('Cancel send', 'إلغاء الإرسال')}
              </Button>
            </div>
          )}
        </article>
      ))}
      <Pager page={page} set={set} more={history.data.length === 50} />
    </>
  );
}
