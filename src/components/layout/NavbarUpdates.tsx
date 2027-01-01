import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight, Bell, BellOff, Building2, CheckCheck, Megaphone, MessagesSquare,
  Settings2, ShieldCheck, WifiOff, X, Zap,
} from 'lucide-react';
import { offline, subscribeConnection } from '@/api/connection';
import { notices } from '@/api/updates';
import { useAction, useInbox, useText } from '@/features/updates/hooks';
import { Button, IconButton } from '@/components/ui/Button';
import './navbar.css';

const badge = (n: number) => n > 99 ? '99+' : String(n);
const kinds: Partial<Record<string, typeof Bell>> = { Admin: Megaphone, Security: ShieldCheck, Property: Building2, Chat: MessagesSquare, Prediction: Zap };

export function NavbarUpdates({ unread, waiting }: { unread: number; waiting: number }) {
  const { t } = useTranslation();
  const l = useText();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLElement>(null);
  const id = useId();
  const messages = l('Messages', 'الرسائل');
  const title = t('nav.inbox');
  const preferences = l('Notification preferences', 'تفضيلات الإشعارات');
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    popup.current?.focus({ preventScroll: true });
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <>
      <NavLink to="/messages" className="icon-btn nav-activity" title={messages}
        aria-label={waiting ? messages + ' (' + badge(waiting) + ')' : messages}>
        <MessagesSquare size={20} aria-hidden="true" />
        {waiting > 0 && <span aria-hidden="true">{badge(waiting)}</span>}
      </NavLink>
      <div className="nav-notices" ref={root}>
        <button type="button" ref={trigger} className="icon-btn nav-activity" title={title}
          aria-label={unread ? title + ' (' + unread + ')' : title}
          aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
          onClick={() => setOpen(value => !value)}>
          <Bell size={20} aria-hidden="true" />
          {unread > 0 && <span aria-hidden="true">{badge(unread)}</span>}
        </button>
        {open && (
          <section className="notice-popup" id={id} ref={popup} tabIndex={-1} role="dialog" aria-label={title}>
            <div className="notice-head">
              <h2>{title}</h2>
              <Link className="icon-btn" to="/notifications/preferences" aria-label={preferences} title={preferences}>
                <Settings2 size={18} aria-hidden="true" />
              </Link>
              <IconButton label={t('common.close')} onClick={close}><X size={18} aria-hidden="true" /></IconButton>
            </div>
            <RecentNotices unread={unread} />
            <Link className="notice-all" to="/notifications/inbox">
              {l('View all notifications', 'عرض كل الإشعارات')}<ArrowRight size={16} className="flip" aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>
    </>
  );
}

function RecentNotices({ unread }: { unread: number }) {
  const l = useText();
  const { t, i18n } = useTranslation();
  const list = useInbox();
  const action = useAction();
  const disconnected = useSyncExternalStore(subscribeConnection, offline);
  const items = list.data?.items.slice(0, 5);
  const format = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <>
      {unread > 0 && (
        <div className="notice-tools">
          <span>{l('Unread', 'غير المقروءة')} · {unread}</span>
          <Button variant="ghost" size="sm" icon={<CheckCheck size={16} aria-hidden="true" />}
            loading={action.isPending} disabled={disconnected}
            onClick={() => action.mutate({ run: notices.readAll, keys: ['inbox'] })}>
            {l('Mark all read', 'تحديد الكل كمقروء')}
          </Button>
        </div>
      )}
      <div className="notice-feed" aria-busy={list.isFetching}>
        {disconnected ? (
          <p className="notice-state" role="status"><WifiOff size={17} aria-hidden="true" />
            {items?.length ? l('Offline. Showing saved notifications.', 'أنت غير متصل. نعرض الإشعارات المحفوظة.')
              : l('Reconnect to load notifications.', 'اتصل بالإنترنت لتحميل الإشعارات.')}
          </p>
        ) : list.isError ? (
          <div className="notice-state" role="alert">
            {l('Couldn’t update notifications.', 'تعذّر تحديث الإشعارات.')}
            <button type="button" className="link-btn" onClick={() => void list.refetch()}>{t('common.retry')}</button>
          </div>
        ) : !items ? (
          <p className="notice-state" role="status">{t('common.loading')}…</p>
        ) : !items.length && (
          <div className="notice-state notice-empty" role="status">
            <BellOff size={24} aria-hidden="true" />
            {l('No notifications yet', 'لا توجد إشعارات بعد')}
          </div>
        )}
        {items?.map(n => {
          const kind = n.kind.split('.')[0];
          const Icon = Object.hasOwn(kinds, kind) ? kinds[kind] ?? Bell : Bell;
          return (
            <Link key={n.id} className="notice-entry" data-unread={!n.readAt}
              to={'/notifications/inbox?item=' + encodeURIComponent(n.id)}
              onClick={() => {
                if (!n.readAt && !disconnected && !action.isPending)
                  action.mutate({ run: () => notices.read(n.id), keys: ['inbox'] });
              }}>
              <span className="notice-kind" data-kind={kind}><Icon size={18} aria-hidden="true" /></span>
              <span className="notice-copy">
                <strong dir="auto">{n.title}</strong>
                <span dir="auto">{n.body}</span>
                <time dateTime={n.createdAt}>{format.format(new Date(n.createdAt))}</time>
              </span>
              {!n.readAt && <span className="notice-dot"><span className="sr-only">{l('Unread', 'غير مقروء')}</span></span>}
            </Link>
          );
        })}
      </div>
    </>
  );
}
