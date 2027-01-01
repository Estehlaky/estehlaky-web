import { useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Fields';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/Pagination';
import { useDebounced } from '@/hooks/useDebounced';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { useUserSearch } from './queries';
import { RoleChips } from './UserPicker';
import { UserRolesDialog } from './UserRolesDialog';

const PAGE_SIZE = 20;

export function UsersTab() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(text.trim(), 300);
  const settled = search === text.trim();
  const users = useUserSearch(text.trim(), page, PAGE_SIZE, settled);
  // Kept by id and read from the live list, so the dialog shows the roles as they are after every change.
  const [managingId, setManagingId] = useState<string | null>(null);
  const managing = users.data?.items.find((u) => u.id === managingId) ?? null;

  return (
    <div className="stack-lg">
      <div>
        <h2>{t('admin.users.title')}</h2>
        <p className="muted">{t('admin.users.subtitle')}</p>
      </div>

      <TextField
        label={t('admin.users.search')}
        placeholder={t('admin.users.placeholder')}
        value={text}
        maxLength={100}
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value);
          setPage(1);
        }}
      />

      {!settled || users.isPending ? (
        <ListSkeleton rows={3} />
      ) : users.isError ? (
        <ErrorState message={errorMessage(users.error, t)} onRetry={() => void users.refetch()} />
      ) : users.data.items.length === 0 ? (
        <EmptyState icon={<Search size={26} />} title={t('admin.users.empty.title')} body={t('admin.users.empty.body')} />
      ) : (
        <>
          <p className="muted" aria-live="polite">
            {t('admin.users.total', { count: users.data.totalCount })}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t('admin.users.cols.person')}</th>
                  <th scope="col">{t('admin.users.cols.roles')}</th>
                  <th scope="col">{t('admin.users.cols.joined')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('admin.users.cols.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.data.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.fullName || u.email}</strong>
                      {u.fullName && <div className="muted">{u.email}</div>}
                    </td>
                    <td>
                      <RoleChips roles={u.roles} />
                    </td>
                    <td>{fmt.date(u.createdAt)}</td>
                    <td>
                      <span className="row">
                        <Button variant="secondary" size="sm" onClick={() => setManagingId(u.id)}>
                          {t('admin.users.manage.action')}
                        </Button>
                        <Link className="link-btn" to={`/admin/audit?userId=${u.id}`}>
                          {t('admin.users.auditTrail')}
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={users.data.page} totalPages={users.data.totalPages} onPage={setPage} />
        </>
      )}

      <UserRolesDialog user={managing} onClose={() => setManagingId(null)} />
    </div>
  );
}
