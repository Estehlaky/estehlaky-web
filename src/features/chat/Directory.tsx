import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Check, CirclePlus, Search, UserRoundCheck, UserRoundPlus, X } from 'lucide-react';
import { request } from '@/api/client';
import { useUser } from '@/auth/AuthContext';
import { Dialog } from '@/components/ui/Dialog';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { Pager, Pending } from '../updates/Shared';
import { useAction, useText } from '../updates/hooks';
import { general } from '../properties/chat';
import { searchReady } from './rules';

import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/lib/errorMessage';
import { checked, directory, type Person } from './contracts';

export type { Person } from './contracts';
export type Section = 'all' | 'groups' | 'requests' | 'contacts';

export function SearchBox({
  value,
  change,
  picker = false,
}: {
  value: string;
  change: (value: string) => void;
  picker?: boolean;
}) {
  const l = useText();
  const label = picker
    ? l('Name, email, phone or ID', 'الاسم أو البريد أو الهاتف أو المعرّف')
    : l('Search people and chats', 'ابحث عن أشخاص ومحادثات');
  return (
    <div className="chat-search">
      <Search size={18} aria-hidden="true" />
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        maxLength={picker ? 2100 : 256}
        value={value}
        onChange={(e) => change(e.target.value)}
        aria-label={label}
        dir={value ? 'auto' : undefined}
        placeholder={label}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
      {value && (
        <IconButton label={l('Clear search', 'مسح البحث')} onClick={() => change('')}>
          <X size={16} />
        </IconButton>
      )}
    </div>
  );
}

function SaveContact({ person }: { person: Person }) {
  const l = useText();
  const save = useAction();
  const label = person.saved ? l('Remove contact', 'حذف جهة الاتصال') : l('Save contact', 'حفظ جهة الاتصال');
  return (
    <IconButton
      label={label}
      aria-pressed={person.saved}
      disabled={save.isPending}
      onClick={() =>
        save.mutate({
          keys: ['chat-directory'],
          run: () =>
            request('/api/v1/chat/contacts/' + person.userId, { method: person.saved ? 'DELETE' : 'PUT' }),
          success: person.saved
            ? l('Contact removed', 'تم حذف جهة الاتصال')
            : l('Contact saved', 'تم حفظ جهة الاتصال'),
        })
      }
    >
      {person.saved ? <UserRoundCheck size={18} /> : <UserRoundPlus size={18} />}
    </IconButton>
  );
}

export function PersonLabel({ person }: { person: Person }) {
  const l = useText();
  return (
    <>
      <Avatar name={person.name} />
      <span className="chat-label">
        <strong className="truncate" dir="auto">
          {person.name || l('Member', 'عضو')}
        </strong>
        <small className="truncate">
          <bdi dir="ltr">#{person.userId.slice(-8)}</bdi>
          {person.unverified && <span className="chat-warning"> · {l('Unverified', 'غير موثّق')}</span>}
        </small>
      </span>
    </>
  );
}

export function Directory({
  query,
  scope,
  choose,
  selected,
  savingContact = false,
  exclude = [],
  full = false,
  page = 1,
  setPage,
}: {
  query: string;
  scope: Section | 'people';
  choose: (p: Person) => void;
  selected?: string[];
  savingContact?: boolean;
  exclude?: string[];
  full?: boolean;
  page?: number;
  setPage?: (n: number) => void;
}) {
  const user = useUser();
  const l = useText();
  const text = query.trim();
  // Enabling even an empty contacts search on mount sends two requests under Strict Mode.
  const [settled, settle] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => settle(text), text ? 350 : 180);
    return () => window.clearTimeout(timer);
  }, [text]);
  const ready = text === settled && (text ? searchReady(text) : scope === 'contacts');
  const results = useQuery({
    queryKey: ['chat-directory', user.id, scope, ready ? text : null, page],
    enabled: ready,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    // Each query has a distinct key. Let a submitted JSON search finish when a picker
    // closes so it cannot reset the request stream. Session changes still abort it.
    queryFn: async () =>
      checked(directory, await request('/api/v1/chat/search', { method: 'POST', body: { query: text, scope, page } })),
  });
  if (text && !searchReady(text))
    return (
      <small className="chat-hint">
        {text.length < 2
          ? l('Type at least two characters.', 'أدخل حرفين على الأقل.')
          : l('Enter one name or a list of chat IDs.', 'أدخل اسماً واحداً أو قائمة معرّفات.')}
      </small>
    );
  if (!text && savingContact) return null;
  if (!ready || results.isLoading)
    return (
      <small className="chat-hint" role="status">
        {l('Searching…', 'جارٍ البحث…')}
      </small>
    );
  if (!results.isSuccess) return <Pending query={results} />;
  const { people, rooms, properties, more } = results.data;
  const matches = people.filter((p) => !exclude.includes(p.userId));
  const hasRows = matches.length + rooms.length + properties.length > 0;
  return (
    <div className="chat-results">
      {rooms.length > 0 && <strong className="chat-section">{l('Chats', 'المحادثات')}</strong>}
      {rooms.map((r) => (
        <Link className="chat-link" key={r.id} to={'/messages/' + r.id}>
          <Avatar name={r.name} square={!r.direct} />
          <span className="chat-label">
            <strong className="truncate" dir="auto">
              {r.name || l('Former member', 'عضو سابق')}
            </strong>
            <small>
              {r.invited
                ? l('Invitation', 'دعوة')
                : r.direct
                  ? l('Direct message', 'رسالة خاصة')
                  : l('Private group', 'مجموعة خاصة')}
            </small>
          </span>
        </Link>
      ))}
      {properties.length > 0 && (
        <strong className="chat-section">{l('Property rooms', 'غرف العقارات')}</strong>
      )}
      {properties.map((r) => (
        <Link
          key={r.propertyId + r.id}
          className="chat-link"
          to={'/properties/' + r.propertyId + '/chat?room=' + r.id}
        >
          <Avatar name={r.propertyName} square />
          <span className="chat-label">
            <strong className="truncate" dir="auto">
              {r.id === general ? l('General', 'عام') : r.name}
            </strong>
            <small className="truncate" dir="auto">
              {r.propertyName}
            </small>
          </span>
        </Link>
      ))}
      {matches.length > 0 && (
        <strong className="chat-section">
          {scope === 'contacts' ? l('Saved contacts', 'جهات الاتصال المحفوظة') : l('People', 'الأشخاص')}
        </strong>
      )}
      {matches.map((p) => {
        const active = selected?.includes(p.userId);
        return (
          <div className="chat-person" key={p.userId}>
            <button
              type="button"
              className="chat-link"
              aria-pressed={active}
              disabled={(full && !active) || (savingContact && p.saved)}
              onClick={() => choose(p)}
            >
              <PersonLabel person={p} />
              {savingContact && (p.saved ? <Check size={18} /> : <UserRoundPlus size={18} />)}
              {selected && (active ? <Check size={18} /> : <CirclePlus size={18} />)}
            </button>
            {!selected && !savingContact && <SaveContact person={p} />}
          </div>
        );
      })}
      {!hasRows && (
        <p className="chat-hint" role="status">
          {text
            ? people.length
              ? l('Already in this group.', 'موجود بالفعل في المجموعة.')
              : l(
                  'No matches. Try a name, full email, phone number or ID.',
                  'لا توجد نتائج. جرّب الاسم أو البريد الكامل أو رقم الهاتف أو المعرّف.',
                )
            : l(
                'No saved contacts here yet. Search for someone to get started.',
                'لا توجد جهات اتصال محفوظة هنا بعد. ابحث عن شخص للبدء.',
              )}
        </p>
      )}
      {scope === 'contacts' && setPage ? (
        <Pager page={page} set={setPage} more={more} />
      ) : (
        more && (
          <small className="chat-hint">
            {l('Refine your search for more matches.', 'حدّد بحثك لعرض نتائج أدق.')}
          </small>
        )
      )}
    </div>
  );
}

export function AddContact({
  initial,
  close,
  done,
}: {
  initial: string;
  close: () => void;
  done: () => void;
}) {
  const l = useText();
  const [query, setQuery] = useState(initial);
  const save = useAction(true);
  const { t } = useTranslation();
  return (
    <Dialog
      open
      title={l('Add contact', 'إضافة جهة اتصال')}
      onClose={close}
      description={l(
        'Choose a person to save privately. They won’t receive a request.',
        'اختر شخصاً لحفظه في جهات اتصالك الخاصة. لن يصله طلب.',
      )}
    >
      <SearchBox value={query} change={setQuery} picker />
      {save.isError && <p className="chat-save-error" role="alert">{errorMessage(save.error, t)}</p>}
      <div className="chat-options">
        <Directory
          query={query}
          scope="people"
          savingContact
          full={save.isPending}
          choose={(p) =>
            save.mutate({
              keys: ['chat-directory'],
              run: () => request('/api/v1/chat/contacts/' + p.userId, { method: 'PUT' }),
              success: l('Contact saved', 'تم حفظ جهة الاتصال'),
              done,
            })
          }
        />
      </div>
    </Dialog>
  );
}
