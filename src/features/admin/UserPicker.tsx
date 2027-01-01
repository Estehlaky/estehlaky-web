import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminUserDto } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useDebounced } from '@/hooks/useDebounced';
import { errorMessage } from '@/lib/errorMessage';
import { useUserSearch } from './queries';

const MIN_CHARS = 2;

/** Find a person by name or email and pick them. `roleName` greys out people who already hold it. */
export function UserPicker({
  roleName,
  onPick,
  busyUserId,
}: {
  roleName: string;
  onPick: (user: AdminUserDto) => void;
  busyUserId?: string | null;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const search = useDebounced(text.trim(), 300);
  const enabled = search === text.trim() && search.length >= MIN_CHARS;
  const results = useUserSearch(text.trim(), 1, 8, enabled);

  return (
    <div className="stack">
      <TextField
        label={t('admin.picker.label')}
        hint={t('admin.picker.hint')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoComplete="off"
        maxLength={100}
      />
      {enabled && results.isError && <Alert>{errorMessage(results.error, t)}</Alert>}
      {enabled && results.data && (
        <ul className="picker-list" aria-live="polite">
          {results.data.items.length === 0 && <li className="muted">{t('admin.picker.none')}</li>}
          {results.data.items.map((u) => {
            const has = u.roles.some((r) => r.toLowerCase() === roleName.toLowerCase());
            return (
              <li key={u.id} className="person-row">
                <div>
                  <strong>{u.fullName || u.email}</strong>
                  {u.fullName && <div className="muted">{u.email}</div>}
                  <RoleChips roles={u.roles} />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={has}
                  loading={busyUserId === u.id}
                  onClick={() => onPick(u)}
                >
                  {has ? t('admin.picker.has') : t('admin.picker.give')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function RoleChips({ roles }: { roles: string[] }) {
  const { t } = useTranslation();
  if (roles.length === 0) return <span className="muted">{t('admin.users.noRoles')}</span>;
  return (
    <span className="chips">
      {roles.map((r) => (
        <span key={r} className="chip">
          {r}
        </span>
      ))}
    </span>
  );
}
