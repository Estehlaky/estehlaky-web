import { badgesChanged } from './badges';
import { lazy } from '@/api/pageLoad';
import { Suspense, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { notices, type Notice } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState, ListSkeleton } from '@/components/ui/feedback';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAction, useInbox, useScopes, useSettings, useText } from './hooks';
import { internalLink } from './helpers';
import { Pending, Pager } from './Shared';
import './updates.css';

const Preferences = lazy(() => import('./Preferences').then(m => ({ default: m.Preferences })));
const Announcements = lazy(() => import('./Announcements').then(m => ({ default: m.Announcements })));

export function Notifications() {
  const l = useText();
  const settings = useSettings();
  const [params] = useSearchParams();
  const item = params.get('item');
  const { tab = 'inbox' } = useParams();
  const [selected, select] = useState<string>();
  const scopes = useScopes(tab === 'preferences', selected);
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
      <Suspense fallback={<ListSkeleton />}>
        {tab === 'inbox' ? (
          item ? (
            <Detail id={item} />
          ) : (
            <Inbox />
          )
        ) : !settings.data ? (
          <Pending query={settings} />
        ) : tab === 'preferences' ? (
          <Preferences settings={settings.data} scopes={scopes} select={select} />
        ) : send && (tab === 'send' || tab === 'history') ? (
          <Announcements key={tab + settings.data.isAdmin} history={tab === 'history'} admin={settings.data.isAdmin} />
        ) : (
          <Navigate to="/notifications/inbox" replace />
        )}
      </Suspense>
    </div>
  );
}

// Project the pending read onto just this item. Never roll back a whole inbox over a live alert.
function useMarkRead() {
  const cache = useQueryClient();
  const toast = useToast();
  const { t } = useTranslation();
  const mutation = useMutation({
    mutationFn: notices.read,
    onSuccess: () => {
      window.dispatchEvent(new Event(badgesChanged));
      return cache.invalidateQueries({ queryKey: ['inbox'] });
    },
    onError: error => {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        toast.error(errorMessage(error, t));
    },
  });
  const isUnread = (notice: Notice) =>
    !notice.readAt && !(mutation.isPending && mutation.variables === notice.id);
  return { mark: mutation.mutate, pending: mutation.isPending, isUnread };
}

function Inbox() {
  const l = useText();
  const action = useAction();
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const list = useInbox(page, unread);
  const items = list.data?.items ?? [];
  const update = (run: () => Promise<void>, removed = false) =>
    action.mutate({
      run,
      keys: ['inbox'],
      done: () => {
        if (removed && items.length === 1 && page > 1) setPage(page - 1);
      },
    });
  const { mark, pending, isUnread } = useMarkRead();
  const busy = action.isPending || pending;
  const read = (n: Notice) => mark(n.id, {
    onSuccess: () => {
      if (unread && items.length === 1 && page > 1) setPage(page - 1);
    },
  });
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
            disabled={busy}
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
            <article key={n.id} className="panel up-item" data-unread={isUnread(n)}>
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
                      if (!busy && isUnread(n)) read(n);
                    }}
                  >
                    {l('Open', 'فتح')}
                  </Link>
                )}
                {isUnread(n) && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => read(n)}>
                    {l('Mark read', 'تحديد كمقروء')}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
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
  const { mark, pending, isUnread } = useMarkRead();
  const valid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
  const cache = useQueryClient();
  const item = useQuery<Notice>({
    queryKey: ['inbox', 'item', id],
    queryFn: ({ signal }) => notices.get(id, signal),
    placeholderData: () => cache.getQueryData<{ items: Notice[] }>(['inbox', 1, false])?.items.find(n => n.id === id),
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
        <article className="panel up-item" data-unread={isUnread(n)}>
          <time className="muted">{new Date(n.createdAt).toLocaleString(document.documentElement.lang)}</time>
          <h2 dir="auto">{n.title}</h2>
          <p className="up-body" dir="auto">
            {n.body}
          </p>
          <div className="row">
            {link && <Link to={link}>{l('Open', 'فتح')}</Link>}
            {isUnread(n) && (
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => mark(n.id)}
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
