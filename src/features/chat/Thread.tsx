import { receiptState } from './receipts';
import { useReceipts } from './useReceipts';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  Download,
  Paperclip,
  Trash2,
  Pin,
  Send,
  X,
} from 'lucide-react';
import { newId } from '@/lib/newId';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { MessageActions } from './MessageActions';
import { checked, history, messageId, type Message } from './contracts';
import { request } from '@/api/client';
import { offline } from '@/api/connection';
import { ApiError, isTransient } from '@/api/errors';
import { useUser } from '@/auth/AuthContext';
import { Button, IconButton } from '@/components/ui/Button';
import { useAction, useText } from '../updates/hooks';
import { Pending } from '../updates/Shared';
import { root } from '../properties/chat';
import { conversations } from './conversations';
import { validAttachment } from './rules';
import './chat.css';

function useTyping(room: string, propertyId?: string) {
  const [typing, setTyping] = useState<string[]>([]);
  useEffect(() => {
    const timers = new Map<string, number>();
    const pulse = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (data?.roomId !== room || (data.propertyId ?? undefined) !== propertyId) return;
      const id = data.userId;
      window.clearTimeout(timers.get(id));
      setTyping((prev) => (prev.includes(id) ? prev : [...prev, id]));
      timers.set(
        id,
        window.setTimeout(() => {
          timers.delete(id);
          setTyping((prev) => prev.filter((i) => i !== id));
        }, 4000),
      );
    };
    const clear = () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
      setTyping([]);
    };
    window.addEventListener('offline', clear);
    window.addEventListener('chat-typing', pulse);
    return () => {
      window.removeEventListener('offline', clear);
      window.removeEventListener('chat-typing', pulse);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [room, propertyId]);
  return typing;
}

function TypingIndicator({ room, propertyId, name }: {
  room: string; propertyId?: string; name: (id: string) => string;
}) {
  const typing = useTyping(room, propertyId);
  const l = useText();
  return (
    <small className="muted" aria-live="polite">
      {typing.length > 0 && typing.map(name).join(l(', ', '، ')) + l(' typing…', ' يكتب…')}
    </small>
  );
}

export function Thread({ room, propertyId, header }: { room: string; propertyId?: string; header?: ReactNode }) {
  const user = useUser();
  const l = useText();
  const [before, page] = useState<number>();
  const [draft, setDraft] = useState('');
  const [file, attach] = useState<File>();
  const [clientId, renew] = useState(() => newId());
  const [editing, edit] = useState<number>();
  const [menu, showMenu] = useState<{ id: number; anchor: HTMLElement }>();
  const { ask, confirmation } = useConfirmation();
  const [fileError, showError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lastPulse = useRef(0);
  const action = useAction();
  const download = useAction();
  const [uploading, setUploading] = useState<AbortController>();
  const [downloading, setDownloading] = useState<AbortController>();
  const path = propertyId ? root(propertyId) + '/rooms/' + room : conversations + '/' + room + '/messages';
  // Wait for the mount to settle so Strict Mode cannot start and immediately abort a history read.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const q = useQuery({
    enabled: ready,
    queryKey: ['chat', propertyId ?? 'private', user.id, room, before],
    queryFn: async ({ signal }) =>
      checked(history, await request(path + (before ? '?before=' + before : ''), { signal })),
    retry: false,
    refetchInterval: 15000,
    staleTime: 0,
    gcTime: 0,
  });
  const participants = q.data?.participants;
  const names = useMemo(() => new Map(participants?.map(p => [p.id, p.name])), [participants]);
  const log = useReceipts(path, propertyId, user.id, q.isSuccess ? q.data.messages : undefined, q.dataUpdatedAt);
  if (!q.data || (q.isError && !isTransient(q.error))) return <>{header}<Pending query={q} /></>;
  const { messages, more, actions, muted } = q.data;
  const can = (s: string) => actions.includes(s);
  const name = (id: string) => names.get(id) || l('Member', 'عضو');
  const selected = menu && messages.find((m) => m.id === menu.id);
  const own = selected?.senderId === user.id;
  const locale = l('en', 'ar');
  const timestamp = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const today = day.format(new Date());
  const people = (ids: string[]) => ids.map(name).join(l(', ', '، '));
  const reset = () => {
    setDraft('');
    attach(undefined);
    edit(undefined);
    showError(false);
    renew(newId());
  };
  const put = (suffix: string, body: unknown, done?: () => void) =>
    action.mutate({ run: () => request(path + suffix, { method: 'PUT', body }), keys: ['chat'], done });
  const react = (m: Message, emoji: string) => {
    put('/' + m.id + '/reaction', { emoji: m.reactions.some((x) => x.emoji === emoji && x.mine) ? null : emoji });
  };
  const send = () => {
    if (action.isPending || (!draft.trim() && !file)) return;
    if (editing) {
      put('/' + editing, { action: 'Edit', body: draft }, reset);
      return;
    }
    const form = new FormData();
    if (file) {
      form.append('file', file);
      form.append('clientId', clientId);
      form.append('body', draft);
    }
    const upload = file ? new AbortController() : undefined;
    setUploading(upload);
    action.mutate({
      keys: ['chat'],
      run: async () => {
        try {
          const saved = await request(path + (file ? '/attachments' : ''), {
            method: 'POST',
            body: file ? form : { body: draft, clientId },
            chatMessage: !file,
            signal: upload?.signal,
          });
          return checked(messageId, saved, true);
        } catch (error) {
          if (upload?.signal.aborted) throw new ApiError(0, { uncertain: true });
          throw error;
        } finally {
          setUploading(undefined);
        }
      },
      done: () => {
        reset();
        page(undefined);
      },
    });
  };
  const getFile = (id: number, filename: string) =>
    download.mutate({
      keys: [],
      run: async () => {
        const controller = new AbortController();
        setDownloading(controller);
        const blob = await request<Blob>(path + '/' + id + '/attachment', {
          download: true, signal: controller.signal,
        }).finally(() => setDownloading(undefined));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      },
    });
  return (
    <section className="panel thread">
      <div className="chat-bar thread-toolbar">
        {header}
        <div className="chat-row thread-pages">
          {more && (
            <Button variant="secondary" size="sm" onClick={() => page(messages[0]?.id)}>
              {l('Older messages', 'رسائل أقدم')}
            </Button>
          )}
          {before && (
            <Button size="sm" onClick={() => page(undefined)}>
              {l('Latest', 'الأحدث')}
            </Button>
          )}
          {!header && <small className="muted">
            {q.data.participants.length} {q.data.participants.length === 1 ? l('participant', 'مشارك') : l('participants', 'مشاركون')}
          </small>}
        </div>
        <IconButton
          className="chat-notify"
          label={muted ? l('Enable push', 'تفعيل الإشعارات') : l('Mute push', 'كتم الإشعارات')}
          disabled={action.isPending}
          onClick={() => put('/read', { muted: !muted })}
        >
          {muted ? <BellOff size={18} /> : <Bell size={18} />}
        </IconButton>
      </div>
      {downloading && (
        <Button variant="secondary" size="sm" onClick={() => downloading.abort()}>
          {l('Cancel download', 'إلغاء التنزيل')}
        </Button>
      )}
      <div ref={log} className="thread-log" role="log" aria-label={l('Messages', 'الرسائل')}>
        <div className="thread-content">
          {messages.length === 0 && <p className="muted">{l('No messages yet.', 'لا توجد رسائل بعد.')}</p>}
          {messages.map((m, index) => {
            const mine = m.senderId === user.id;
            const time = new Date(m.sentAt);
            const date = day.format(time);
            const previous = messages[index - 1];
            const newDay = !previous || day.format(new Date(previous.sentAt)) !== date;
            const grouped = !newDay && previous.senderId === m.senderId;
            const canOpen = can('React') || can('PinMessages') || can(mine ? 'DeleteOwn' : 'DeleteOthers') ||
              (mine && can('EditOwn') && can('SendChat') && !!m.body) || mine;
            const state = receiptState(m);
            const total = m.recipientCount ?? 0;
            const status = state === 'read' ? l('Read', 'تمت القراءة')
              : state === 'delivered' ? l('Delivered', 'تم التسليم') : l('Sent', 'تم الإرسال');
            const receipt = total > 1
              ? status + l(' · Delivered ', ' · استلمها ') + m.deliveredBy.length + '/' + total +
                l(' · Read ', ' · قرأها ') + m.readBy.length + '/' + total
              : status;
            return (
              <div key={m.id} className="message-row" data-mine={mine} data-grouped={grouped}>
                {newDay && <span className="message-day">{date === today ? l('Today', 'اليوم') : date}</span>}
                <div className="message-line">
                  <article className="chat-bubble" data-mine={mine} aria-label={mine ? l('You', 'أنت') : name(m.senderId)}
                    onClick={(event) => {
                      if (!canOpen || action.isPending || !window.matchMedia('(hover: none)').matches ||
                          (event.target as Element).closest('button') || window.getSelection()?.toString()) return;
                      showMenu({ id: m.id, anchor: event.currentTarget });
                    }}
                    onContextMenu={(event) => {
                      if (!canOpen || action.isPending || window.getSelection()?.toString()) return;
                      event.preventDefault();
                      showMenu({ id: m.id, anchor: event.currentTarget });
                    }}>
                    {!mine && !grouped && (propertyId || q.data.participants.length > 2) &&
                      <strong dir="auto">{name(m.senderId)}</strong>}
                    <div className="message-body">
                      {m.body && <p dir="auto">{m.body}</p>}
                      {m.file && (
                        <button className="chat-file" type="button" disabled={download.isPending}
                          onClick={() => getFile(m.id, m.file!.name)}>
                          <Download size={16} />
                          <span dir="auto">{m.file.name} · {Math.ceil(m.file.size / 1024)} KB</span>
                        </button>
                      )}
                      <small className="chat-receipt" data-incoming={!mine && !m.readByMe ? m.id : undefined}>
                        {m.pinned && <Pin aria-label={l('Pinned', 'مثبّتة')} size={12} />}
                        {m.editedAt && l('Edited', 'معدّلة')}
                        <time dateTime={m.sentAt} title={date}>{timestamp.format(time)}</time>
                        {mine && <span data-status={state} title={receipt} role="img" aria-label={receipt}>
                          {state === 'sent' ? <Check size={15} /> : <CheckCheck size={16} />}
                        </span>}
                      </small>
                    </div>
                  </article>
                  {canOpen && (
                    <button type="button" className="message-trigger" disabled={action.isPending}
                      aria-label={l('Message options', 'خيارات الرسالة')} aria-haspopup="dialog"
                      aria-expanded={selected?.id === m.id}
                      onClick={(event) => showMenu({ id: m.id, anchor: event.currentTarget })}>
                      <ChevronDown size={17} />
                    </button>
                  )}
                </div>
                {m.reactions.length > 0 && (
                  <div className="bubble-reactions" role="group" aria-label={l('Reactions', 'التفاعلات')}>
                    {m.reactions.map(({ emoji, count, mine: reacted }) => (
                      <button key={emoji} type="button" aria-pressed={reacted}
                        title={reacted ? l('Remove reaction', 'إزالة التفاعل') : l('React', 'تفاعل')}
                        disabled={!can('React') || action.isPending}
                        onClick={() => react(m, emoji)}>
                        <span>{emoji}</span><bdi>{count}</bdi>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {confirmation}
      {selected && menu && !action.isPending && (
        <MessageActions message={selected} anchor={menu.anchor} close={() => showMenu(undefined)}
          readBy={people(selected.readBy)}
          deliveredBy={people(selected.deliveredBy.filter(id => !selected.readBy.includes(id)))}
          sentOnly={own && !selected.deliveredBy.length && !selected.readBy.length}
          react={can('React') ? (emoji) => react(selected, emoji) : undefined}
          edit={own && can('EditOwn') && can('SendChat') && selected.body ? () => {
            reset();
            edit(selected.id);
            setDraft(selected.body);
            input.current?.focus();
          } : undefined}
          pin={can('PinMessages') ? () =>
            put('/' + selected.id, { action: selected.pinned ? 'Unpin' : 'Pin' }) : undefined}
          remove={can(own ? 'DeleteOwn' : 'DeleteOthers') ? () => ask({
            icon: Trash2,
            title: l('Delete this message?', 'حذف الرسالة؟'),
            description: selected.file
              ? l('The message and its attachment will be removed for everyone.', 'ستُحذف الرسالة ومرفقها لدى الجميع.')
              : l('This message will be removed for everyone.', 'ستُحذف هذه الرسالة لدى الجميع.'),
            confirmLabel: l('Delete', 'حذف'),
            onConfirm: () => put('/' + selected.id, { action: 'Delete' }, () => {
              if (editing === selected.id) reset();
            }),
          }) : undefined}
        />
      )}
      <TypingIndicator room={room} propertyId={propertyId} name={name} />
      {can('SendChat') ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {fileError && (
            <p role="alert">
              {l(
                'Select a JPEG, PNG or PDF up to 5 MiB with a filename of up to 128 characters.',
                'اختر ملف JPEG أو PNG أو PDF حتى ٥ ميجابايت وباسم لا يتجاوز ١٢٨ حرفاً.',
              )}
            </p>
          )}
          {file && (
            <div className="chat-row">
              <span className="truncate">{file.name}</span>
              {uploading && (
                <Button variant="secondary" size="sm" onClick={() => uploading.abort()}>
                  {l('Cancel upload', 'إلغاء الرفع')}
                </Button>
              )}
              <IconButton
                disabled={action.isPending}
                label={l('Remove attachment', 'إزالة المرفق')}
                onClick={() => {
                  attach(undefined);
                  renew(newId());
                }}
              >
                <X size={16} />
              </IconButton>
            </div>
          )}
          <div className="chat-composer">
            {can('SendFiles') && !editing && (
              <>
                <input
                  hidden
                  type="file"
                  ref={fileInput}
                  accept=".jpg,.jpeg,.png,.pdf"
                  aria-label={l('Select attachment', 'اختر مرفقاً')}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const valid = validAttachment(f);
                    showError(!valid);
                    attach(valid ? f : undefined);
                    renew(newId());
                  }}
                />
                <IconButton
                  label={l('Attach file', 'إرفاق ملف')}
                  disabled={action.isPending}
                  onClick={() => fileInput.current?.click()}
                >
                  <Paperclip size={19} />
                </IconButton>
              </>
            )}
            <input
              className="input"
              ref={input}
              disabled={action.isPending}
              dir="auto"
              aria-label={l('Message', 'رسالة')}
              placeholder={l('Write a message…', 'اكتب رسالة…')}
              maxLength={2000}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                renew(newId());
                if (!offline() && !editing && e.target.value.trim() && Date.now() - lastPulse.current > 2500) {
                  lastPulse.current = Date.now();
                  void request(path + '/typing', { method: 'POST', pulse: true }).catch(() => {});
                }
              }}
            />
            {editing && (
              <IconButton label={l('Cancel', 'إلغاء')} onClick={reset}>
                <X size={16} />
              </IconButton>
            )}
            <Button
              type="submit"
              className="chat-send"
              aria-label={editing ? l('Save', 'حفظ') : l('Send', 'إرسال')}
              icon={<Send className="flip" size={18} />}
              loading={action.isPending}
              disabled={(!draft.trim() && !file) || (!!file && !can('SendFiles'))}
            >
              <span>{editing ? l('Save', 'حفظ') : l('Send', 'إرسال')}</span>
            </Button>
          </div>
        </form>
      ) : (
        <p>{can('Muted') ? l('You are muted.', 'تم كتمك.') : l('Read only', 'للقراءة فقط')}</p>
      )}
    </section>
  );
}
