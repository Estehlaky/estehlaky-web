import { useState } from 'react';
import { UsersRound, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/errors';
import { errorMessage } from '@/lib/errorMessage';
import { checked, roomId } from './contracts';
import { request } from '@/api/client';
import { useUser } from '@/auth/AuthContext';
import { Button, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useText, useAction } from '../updates/hooks';
import { conversations, type Conversation } from './conversations';
import { Directory, PersonLabel, SearchBox, type Person } from './Directory';
import { canInvite, recipientBatch } from './rules';

interface Props {
  direct?: boolean;
  initial?: string;
  person?: Person;
  group?: Conversation;
  close: () => void;
  open?: (id: string) => void;
}

export function NewConversation({ direct = false, initial = '', person, group, close, open }: Props) {
  const user = useUser();
  const l = useText();
  const create = useAction(true);
  const { t } = useTranslation();
  const client = useQueryClient();
  const [query, search] = useState(initial);
  const [page, setPage] = useState(1);
  const [name, rename] = useState('');
  const [people, select] = useState<Person[]>(person ? [person] : []);
  const exclude = group?.people.map((p) => p.userId) ?? [];
  const limit = direct ? 1 : group ? 50 - exclude.length : 49;
  const ids = people.map((p) => p.userId);
  const paste =
    !direct && /[,،\s]/.test(query.trim())
      ? recipientBatch(query, [...ids, ...exclude], user.id, limit - ids.length)
      : [];
  const ready =
    !query.trim() &&
    canInvite(ids, user.id, direct) &&
    ids.length <= limit &&
    !ids.some((id) => exclude.includes(id)) &&
    (direct || (group ? ids.length > 0 : !!name.trim()));
  const change = (value: string) => {
    search(value);
    setPage(1);
  };
  const remove = (id: string) => {
    if (create.isPending) return;
    if (create.isError) create.reset();
    select(people.filter((p) => p.userId !== id));
  };
  const choose = (p: Person) => {
    if (create.isPending) return;
    if (direct && p.roomId) {
      open?.(p.roomId);
      return;
    }
    if (ids.includes(p.userId)) remove(p.userId);
    else if (ids.length < limit) select([...people, p]);
    change('');
  };
  const submit = () => {
    if (!ready || create.isPending) return;
    create.mutate({
      keys: ['chat', 'chat-directory'],
      run: async () => {
        if (group) {
          await request(conversations + '/' + group.id + '/members', {
            method: 'PUT',
            body: { action: 'Invite', userIds: ids },
          });
          return;
        }
        const id = await request(conversations, {
          method: 'POST',
          body: { name: name.trim(), direct, userIds: ids },
        });
        return checked(roomId, id, true);
      },
    }, {
      // Only navigate if this dialog is still mounted when the save finishes.
      onSuccess: (id) => {
        if (typeof id === 'string') open?.(id);
        else close();
      },
      onError: (error) => {
        // A lost acknowledgement can mean the invite already exists. Refresh before retrying.
        if (error instanceof ApiError && (error.uncertain || error.status === 409)) {
          void client.invalidateQueries({ queryKey: ['chat', 'private'] });
          void client.invalidateQueries({ queryKey: ['chat-directory'] });
        }
      },
    });
  };
  return (
    <Dialog
      open
      onClose={close}
      title={
        direct
          ? l('New message', 'رسالة جديدة')
          : group
            ? l('Add members', 'إضافة أعضاء')
            : l('New group', 'مجموعة جديدة')
      }
      description={
        direct
          ? l(
              'They must accept your request before you can chat.',
              'يجب أن يقبل الشخص طلبك قبل بدء المراسلة.',
            )
          : l(
              'Invited members see messages from the time they join.',
              'يرى المدعوون الرسائل منذ وقت انضمامهم.',
            )
      }
    >
      <form
        className="chat-picker"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {!direct && !group && (
          <label className="field">
            {l('Group name', 'اسم المجموعة')}
            <input
              className="input"
              dir="auto"
              required
              maxLength={80}
              disabled={create.isPending}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
        )}
        {!direct && (
          <div className="chat-bar">
            <strong className="chat-row">
              <UsersRound size={17} />
              {l('People to invite', 'الأشخاص المدعوون')}
            </strong>
            <small className="muted" dir="ltr">
              {people.length} / {limit}
            </small>
          </div>
        )}
        {people.length > 0 && (
          <div className={direct ? 'chat-target' : 'chat-chips'}>
            {people.map((p) =>
              direct ? (
                <div key={p.userId} className="chat-person">
                  <PersonLabel person={p} />
                  <IconButton label={l('Change recipient', 'تغيير المستلم')} onClick={() => remove(p.userId)}>
                    <X size={16} />
                  </IconButton>
                </div>
              ) : (
                <button
                  type="button"
                  key={p.userId}
                  onClick={() => remove(p.userId)}
                  aria-label={l('Remove ', 'إزالة ') + (p.name || p.userId)}
                >
                  <span className="truncate" dir="auto">
                    {p.name || '#' + p.userId.slice(-8)}
                  </span>
                  <X size={14} />
                </button>
              ),
            )}
          </div>
        )}
        {people.some((p) => p.unverified) && (
          <small className="chat-warning" role="status">
            {l(
              'This email or phone is unverified. Check the person’s identity before inviting.',
              'البريد أو الهاتف غير موثّق. تأكد من هوية الشخص قبل دعوته.',
            )}
          </small>
        )}
        {!create.isPending && (!direct || !people.length) && (
          <>
            <SearchBox picker value={query} change={change} />
            {paste.length ? (
              <Button
                variant="secondary"
                onClick={() => {
                  select([
                    ...people,
                    ...paste.map((userId) => ({
                      userId,
                      name: '',
                      saved: false,
                      roomId: null,
                      unverified: false,
                    })),
                  ]);
                  change('');
                }}
              >
                {l('Add pasted IDs', 'إضافة المعرّفات المنسوخة')} ({paste.length})
              </Button>
            ) : (
              <div className="chat-options">
                <Directory
                  scope={query.trim() ? 'people' : 'contacts'}
                  query={query}
                  choose={choose}
                  selected={direct ? undefined : ids}
                  exclude={exclude}
                  full={ids.length >= limit}
                  page={page}
                  setPage={setPage}
                />
              </div>
            )}
          </>
        )}
        {create.isError && (
          <p className="chat-save-error" role="alert">
            {create.error instanceof ApiError && create.error.status === 409 && group
              ? l('Check the member list. Someone may already be invited or the group may be full.',
                  'تحقّق من قائمة الأعضاء. قد يكون أحدهم مدعوًا بالفعل أو المجموعة مكتملة.')
              : errorMessage(create.error, t)}
          </p>
        )}
        <Button type="submit" disabled={!ready} loading={create.isPending}>
          {direct
            ? l('Send request', 'إرسال الطلب')
            : group
              ? l('Send invitations', 'إرسال الدعوات')
              : l('Create group', 'إنشاء المجموعة')}
        </Button>
      </form>
    </Dialog>
  );
}
