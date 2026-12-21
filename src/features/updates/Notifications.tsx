import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { notices, type Notice } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAction, useSettings, useText } from './hooks';
import { internalLink } from './helpers';
import { Pending, Pager } from './Shared';
import { Preferences } from './Preferences';
import { Announcements } from './Announcements';
import './updates.css';

export function Notifications() {
  const l = useText();
  const settings = useSettings();
  const [params] = useSearchParams();
  const item = params.get('item');
  const { tab = 'inbox' } = useParams();
  const title = l('Notifications', 'الإشعارات');
  useDocumentTitle(title);
  const send = settings.data?.canSend;
  const tabs = [
    { to: '/notifications/inbox', label: l('Inbox', 'الوارد') },
    { to: '/notifications/preferences', label: l('Preferences', 'التفضيلات') },
    ...(send
      ? [
          { to: '/notifications/send', label: l('Send', 'إرسال') },
          { to: '/notifications/history', label: l('History', 'السجل') },
        ]
      : []),
  ];
  return (
    <div className="updates">
      <PageHeader title={title} />
      <Tabs items={tabs} label={title} />
      {tab === 'inbox' ? (
        item ? (
          <Detail id={item} />
        ) : (
          <Inbox />
        )
      ) : !settings.data ? (
        <Pending query={settings} />
      ) : tab === 'preferences' ? (
        <Preferences settings={settings.data} />
      ) : send && (tab === 'send' || tab === 'history') ? (
        <Announcements key={tab + settings.data.isAdmin} history={tab === 'history'} admin={settings.data.isAdmin} />
      ) : (
        <Navigate to="/notifications/inbox" replace />
      )}
    </div>
  );
}

function Inbox() {
  const l = useText();
  const action = useAction();
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ['inbox', page, unread],
    queryFn: () => notices.list(page, unread),
    refetchInterval: 60000,
  });
  const items = list.data?.items ?? [];
  const update = (run: () => Promise<void>, removed = false) =>
    action.mutate({
      run,
      keys: ['inbox'],
      done: () => {
        if (removed && items.length === 1 && page > 1) setPage(page - 1);
      },
    });
  const read = (n: Notice) => update(() => notices.read(n.id), unread);
  return (
    <>
      <div className="up-bar">
        <div className="row">
          {[false, true].map((flag) => (
            <Button
              key={String(flag)}
              size="sm"
              aria-pressed={unread === flag}
              variant={unread === flag ? 'primary' : 'secondary'}
              onClick={() => {
                setPage(1);
                setUnread(flag);
              }}
            >
              {flag ? l('Unread', 'غير المقروءة') : l('All', 'الكل')}
            </Button>
          ))}
        </div>
        <div className="row">
          <Button variant="ghost" size="sm" icon={<RefreshCw size={15} />} onClick={() => void list.refetch()}>
            {l('Refresh', 'تحديث')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<CheckCheck size={16} />}
            disabled={action.isPending}
            onClick={() => {
              setPage(1);
              update(notices.readAll);
            }}
          >
            {l('Mark all read', 'تحديد الكل كمقروء')}
          </Button>
        </div>
      </div>
      {!list.data ? (
        <Pending query={list} />
      ) : !items.length ? (
        <EmptyState
          icon={<Bell />}
          title={l('No notifications here', 'لا توجد إشعارات هنا')}
          body={l('New alerts will appear here.', 'ستظهر التنبيهات الجديدة هنا.')}
        />
      ) : (
        items.map((n) => {
          const link =
            internalLink(n.link) ??
            (n.meterId ? '/planning?resource=' + n.meterId : n.propertyId ? '/properties/' + n.propertyId : null);
          return (
            <article key={n.id} className="panel up-item" data-unread={!n.readAt}>
              <div className="up-bar">
                <span className="muted">
                  {n.kind.split('.')[0] === 'Admin'
                    ? l('Announcement', 'إعلان')
                    : n.kind.startsWith('Security.')
                      ? l('Security', 'الأمان')
                      : n.kind.startsWith('Property.')
                        ? l('Property', 'العقار')
                        : l('Updates', 'تحديثات')}{' '}
                  ·{' '}
                  {l(
                    n.priority,
                    (
                      { Normal: 'عادية', Medium: 'متوسطة', High: 'عالية', Critical: 'حرجة' } as Record<string, string>
                    )[n.priority] ?? n.priority,
                  )}
                </span>
                <time className="muted">{new Date(n.createdAt).toLocaleString(document.documentElement.lang)}</time>
              </div>
              <h2 dir="auto">
                <Link to={'/notifications/inbox?item=' + n.id}>{n.title}</Link>
              </h2>
              <p className="up-body" dir="auto">
                {n.body}
              </p>
              <div className="row">
                {link && (
                  <Link
                    to={link}
                    onClick={() => {
                      if (!n.readAt) read(n);
                    }}
                  >
                    {l('Open', 'فتح')}
                  </Link>
                )}
                {!n.readAt && (
                  <Button variant="secondary" size="sm" disabled={action.isPending} onClick={() => read(n)}>
                    {l('Mark read', 'تحديد كمقروء')}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={action.isPending}
                  onClick={() => update(() => notices.dismiss(n.id), true)}
                >
                  {l('Dismiss', 'إخفاء')}
                </Button>
              </div>
            </article>
          );
        })
      )}
      <Pager page={page} set={setPage} more={page * 15 < (list.data?.totalCount ?? 0)} />
    </>
  );
}

function Detail({ id }: { id: string }) {
  const l = useText();
  const action = useAction();
  const valid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
  const item = useQuery({
    queryKey: ['inbox', 'item', id],
    queryFn: () => notices.get(id),
    enabled: valid,
    retry: false,
  });
  if (!valid) return <Navigate to="/notifications/inbox" replace />;
  const n = item.data;
  const link =
    internalLink(n?.link) ??
    (n?.meterId ? '/planning?resource=' + n.meterId : n?.propertyId ? '/properties/' + n.propertyId : null);
  return (
    <>
      <Link to="/notifications/inbox">{l('Back to inbox', 'العودة للوارد')}</Link>
      {!n ? (
        <Pending query={item} />
      ) : (
        <article className="panel up-item" data-unread={!n.readAt}>
          <time className="muted">{new Date(n.createdAt).toLocaleString(document.documentElement.lang)}</time>
          <h2 dir="auto">{n.title}</h2>
          <p className="up-body" dir="auto">
            {n.body}
          </p>
          <div className="row">
            {link && <Link to={link}>{l('Open', 'فتح')}</Link>}
            {!n.readAt && (
              <Button
                variant="secondary"
                loading={action.isPending}
                onClick={() => action.mutate({ run: () => notices.read(n.id), keys: ['inbox'] })}
              >
                {l('Mark read', 'تحديد كمقروء')}
              </Button>
            )}
          </div>
        </article>
      )}
    </>
  );
}
