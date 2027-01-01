import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LogOut, MessageCircleOff, UserRoundMinus, MessageCirclePlus, UsersRound, Mail, ArrowLeft, UserRoundPlus } from 'lucide-react';
import { request } from '@/api/client';
import { useUser } from '@/auth/AuthContext';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { NewConversation } from './NewConversation';
import { CopyButton } from '@/components/ui/CopyButton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Pager, Pending } from '../updates/Shared';
import { useText, useAction } from '../updates/hooks';
import { conversations, useConversations, type Conversation } from './conversations';
import { Thread } from './Thread';
import { AddContact, Directory, SearchBox, type Section, type Person } from './Directory';
import './chat.css';

export function MessagesPage() {
  const { roomId } = useParams();
  const l = useText();
  const user = useUser();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [section, filter] = useState<Section>('all');
  const [query, search] = useState('');
  const [person, pick] = useState<Person>();
  const listing = useConversations(page, undefined, true, section === 'contacts' ? 'all' : section);
  const rows = listing.data?.items ?? [];
  const current = rows.find((r) => r.id === roomId);
  const fallback = useConversations(1, roomId, !!roomId && !current && listing.isSuccess);
  const room = current ?? fallback.data?.items[0];
  const to = params.get('to');
  const mode = params.get('new') ?? (to || person ? 'direct' : null);
  useDocumentTitle(l('Messages', 'الرسائل'));
  const close = () => {
    pick(undefined);
    setParams({}, { replace: true });
  };
  const change = (value: string) => {
    search(value);
    setPage(1);
  };
  const reset = () => {
    change('');
    filter('all');
    pick(undefined);
  };
  const open = (id: string) => {
    reset();
    nav('/messages/' + id, { replace: !!mode });
  };
  const tabs: [Section, string][] = [
    ['all', l('All', 'الكل')],
    ['groups', l('Groups', 'المجموعات')],
    ['requests', l('Requests', 'الطلبات')],
    ['contacts', l('Contacts', 'جهات الاتصال')],
  ];
  return (
    <div className="stack-lg messages-page" data-open={!!roomId}>
      <header className="chat-bar">
        <h1>{l('Messages', 'الرسائل')}</h1>
        <div className="chat-row">
          <Button
            variant="secondary"
            icon={<UsersRound size={17} />}
            onClick={() => setParams({ new: 'group' })}
          >
            {l('New group', 'مجموعة جديدة')}
          </Button>
          <Button icon={<MessageCirclePlus size={17} />} onClick={() => setParams({ new: 'direct' })}>
            {l('New message', 'رسالة جديدة')}
          </Button>
        </div>
      </header>
      <div className="chat-layout" data-open={!!roomId}>
        <aside className="panel chat-list">
          <div className="chat-tools">
            <SearchBox value={query} change={change} />
            <div className="chat-filters" role="group" aria-label={l('Chat filters', 'تصفية المحادثات')}>
              {tabs.map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={key === section}
                  onClick={() => {
                    filter(key);
                    setPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {section === 'contacts' && (
            <Button
              variant="ghost"
              size="sm"
              icon={<UserRoundPlus size={17} />}
              onClick={() => setParams({ new: 'contact' })}
            >
              {l('Add contact', 'إضافة جهة اتصال')}
            </Button>
          )}
          {section === 'contacts' || query.trim() ? (
            <Directory
              query={query}
              scope={section}
              page={page}
              setPage={setPage}
              choose={(p) => (p.roomId ? open(p.roomId) : pick(p))}
            />
          ) : !listing.isSuccess ? (
            <Pending query={listing} />
          ) : (
            <>
              {!rows.length && (
                <p className="chat-hint">
                  {section === 'groups'
                    ? l('No groups yet.', 'لا توجد مجموعات بعد.')
                    : section === 'requests'
                      ? l('No pending invitations.', 'لا توجد دعوات معلقة.')
                      : l(
                          'Find someone by name, email, phone number or ID.',
                          'ابحث بالاسم أو البريد أو رقم الهاتف أو المعرّف.',
                        )}
                </p>
              )}
              {rows.map((r) => (
                <Link
                  to={'/messages/' + r.id}
                  key={r.id}
                  aria-current={roomId === r.id ? 'page' : undefined}
                  className="chat-link"
                >
                  <Avatar name={r.name} square={!r.direct} />
                  <span className="chat-label">
                    <strong className="truncate">
                      <bdi>{r.name || l('Former member', 'عضو سابق')}</bdi>
                    </strong>
                    <small className="truncate">
                      {r.invited
                        ? l('Invitation', 'دعوة')
                        : r.pending
                          ? l('Awaiting acceptance', 'بانتظار الموافقة')
                          : r.direct
                            ? l('Direct message', 'رسالة خاصة')
                            : l('Private group', 'مجموعة خاصة')}
                    </small>
                  </span>
                  <span className="chat-meta">
                    {r.activity && (
                      <time dateTime={r.activity}>{activityTime(r.activity, l('en', 'ar'))}</time>
                    )}
                    {r.invited ? (
                      <Mail size={16} />
                    ) : (
                      r.unread > 0 && <span className="up-count">{r.unread}</span>
                    )}
                  </span>
                </Link>
              ))}
              <Pager page={page} set={setPage} more={listing.data.more} />
            </>
          )}
          <details>
            <summary>{l('My chat ID', 'معرّف المحادثة الخاص بي')}</summary>
            <code dir="ltr">{user.id}</code>
            <CopyButton value={user.id} />
          </details>
        </aside>
        <div className="chat-main stack-lg">
          {roomId && (
            <Link to="/messages" className="back-link">
              <ArrowLeft className="flip" size={16} />
              {l('All conversations', 'كل المحادثات')}
            </Link>
          )}
          {!roomId ? (
            <div className="panel chat-welcome">
              <span className="chat-start">
                <MessageCirclePlus size={32} />
              </span>
              <h2>{l('Start a conversation', 'ابدأ محادثة')}</h2>
              <p>
                {l(
                  'Search by name, full email, phone number or chat ID.',
                  'ابحث بالاسم أو البريد الكامل أو رقم الهاتف أو معرّف المحادثة.',
                )}
              </p>
              <Button
                variant="secondary"
                icon={<UserRoundPlus size={17} />}
                onClick={() => setParams({ new: 'direct' })}
              >
                {l('Find people', 'البحث عن أشخاص')}
              </Button>
            </div>
          ) : room ? (
            <ConversationView key={room.id} room={room} />
          ) : !listing.isSuccess || !fallback.isSuccess ? (
            <Pending query={listing.isSuccess ? fallback : listing} />
          ) : (
            <p>{l('Conversation unavailable.', 'المحادثة غير متاحة.')}</p>
          )}
        </div>
      </div>
      {mode === 'contact' ? (
        <AddContact
          initial={query}
          close={close}
          done={() => {
            change('');
            close();
          }}
        />
      ) : (
        mode && (
          <NewConversation
            key={mode}
            direct={mode === 'direct'}
            initial={to ?? ''}
            person={person}
            close={close}
            open={open}
          />
        )
      )}
    </div>
  );
}

function activityTime(value: string, locale: string) {
  const stamp = new Date(value);
  return stamp.toDateString() === new Date().toDateString()
    ? stamp.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
    : stamp.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

function ConversationView({ room }: { room: Conversation }) {
  const l = useText();
  const user = useUser();
  const nav = useNavigate();
  const save = useAction();
  const [invite, setInvite] = useState(false);
  const { ask, confirmation } = useConfirmation();
  const owner = user.id === room.ownerId;
  const endLabel = room.direct
    ? l('End chat', 'إنهاء المحادثة')
    : owner ? l('Close group', 'إغلاق المجموعة') : l('Leave group', 'مغادرة المجموعة');
  const [ending, setEnding] = useState(false);
  const act = (action: string, userId?: string) => {
    const exit = ['Leave', 'Decline', 'Close'].includes(action);
    if (exit) setEnding(true);
    save.mutate(
      {
        run: () =>
          request(conversations + '/' + room.id + '/members', { method: 'PUT', body: { action, userId } }),
        keys: ['chat', 'chat-directory'],
        done: () => {
          if (exit) nav('/messages', { replace: true });
          setInvite(false);
        },
      },
      { onError: () => setEnding(false) },
    );
  };
  const title = room.name || l('Former member', 'عضو سابق');
  const header = (
    <div className="chat-info">
      <div className="chat-bar">
        <Avatar name={title} square={!room.direct} />
        <div className="chat-identity">
          <h2 className="truncate" title={title}><bdi>{title}</bdi></h2>
          <small>{room.direct ? l('Direct message', 'رسالة خاصة') : l('Private group', 'مجموعة خاصة')}</small>
        </div>
        {!room.invited && (
          <Button
            variant="ghost"
            size="sm"
            className="end-chat"
            icon={<LogOut className="flip" size={17} />}
            aria-label={endLabel}
            title={endLabel}
            disabled={save.isPending}
            onClick={() => ask({
              icon: room.direct || owner ? MessageCircleOff : LogOut,
              title: room.direct
                ? l('End this chat?', 'إنهاء المحادثة؟')
                : owner ? l('Close this group?', 'إغلاق المجموعة؟') : l('Leave this group?', 'مغادرة المجموعة؟'),
              description: room.direct
                ? l('The chat will close for both of you. Neither of you will be able to send or read messages here.',
                    'ستنتهي المحادثة للطرفين. لن يتمكّن أيّ منكما من قراءة الرسائل أو إرسال رسائل جديدة هنا.')
                : owner
                  ? l('Everyone will lose access to the group and its messages.', 'سيفقد جميع الأعضاء الوصول إلى المجموعة ورسائلها.')
                  : l('You will need a new invitation to rejoin.', 'ستحتاج إلى دعوة جديدة للعودة إلى المجموعة.'),
              confirmLabel: endLabel,
              children: room.name && <div className="decision-summary"><bdi>{room.name}</bdi></div>,
              onConfirm: () => act(owner && !room.direct ? 'Close' : 'Leave'),
            })}
          >
            <span>{endLabel}</span>
          </Button>
        )}
      </div>
      {room.invited ? (
        <div className="stack-lg">
          <p>
            {l('Invitation from', 'دعوة من')} {room.people.find((p) => p.userId === room.ownerId)?.name}
          </p>
          <div className="chat-row">
            <Button loading={save.isPending} onClick={() => act('Accept')}>
              {l('Accept', 'قبول')}
            </Button>
            <Button variant="secondary" disabled={save.isPending} onClick={() => act('Decline')}>
              {l('Decline', 'رفض')}
            </Button>
          </div>
        </div>
      ) : room.pending ? (
        <p className="muted">
          {l('Waiting for the other person to accept.', 'في انتظار قبول الطرف الآخر.')}
        </p>
      ) : (
        !room.direct && (
          <details>
            <summary>
              {l('Members', 'الأعضاء')} · {room.people.length}
            </summary>
            {room.people.map((p) => (
              <div className="chat-bar" key={p.userId}>
                <span>
                  {p.name}{' '}
                  {p.userId === room.ownerId
                    ? l('· Owner', '· المالك')
                    : !p.joined
                      ? l('· Invited', '· مدعو')
                      : ''}
                </span>
                {owner && p.userId !== user.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={save.isPending}
                    onClick={() => ask({
                      icon: UserRoundMinus,
                      title: p.joined ? l('Remove member?', 'إزالة العضو؟') : l('Cancel invitation?', 'إلغاء الدعوة؟'),
                      description: p.joined
                        ? l('This member will lose access to the group.', 'سيفقد هذا العضو الوصول إلى المجموعة.')
                        : l('This invitation will stop working.', 'لن يتمكن هذا الشخص من قبول الدعوة.'),
                      children: <div className="decision-summary"><bdi>{p.name}</bdi></div>,
                      confirmLabel: p.joined ? l('Remove', 'إزالة') : l('Cancel invitation', 'إلغاء الدعوة'),
                      onConfirm: () => act('Remove', p.userId),
                    })}
                  >
                    {l('Remove', 'إزالة')}
                  </Button>
                )}
              </div>
            ))}
            {owner && (
              <Button
                variant="secondary"
                icon={<UserRoundPlus size={16} />}
                disabled={room.people.length >= 50 || save.isPending}
                onClick={() => setInvite(true)}
              >
                {l('Add members', 'إضافة أعضاء')}
              </Button>
            )}
            {owner && invite && <NewConversation group={room} close={() => setInvite(false)} />}
          </details>
        )
      )}
    </div>
  );
  return (
    <>
      {confirmation}
      {room.invited || room.pending || ending ? header : <Thread room={room.id} header={header} />}
    </>
  );
}
