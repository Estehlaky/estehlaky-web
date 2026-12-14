import { useMemo, useState } from 'react';
import { ScrollText, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AuditFilter } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { CheckField, SelectField, TextField } from '@/components/ui/Fields';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/Pagination';
import { useFormat } from '@/hooks/useFormat';
import { endOfDayIso, startOfDayIso } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { useAuditEventTypes, useAuditLogs } from './queries';

function prettyDetails(details: string | null): string {
  if (!details) return '';
  try {
    return JSON.stringify(JSON.parse(details), null, 2);
  } catch {
    return details;
  }
}

export function AuditTab() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const [params, setParams] = useSearchParams();
  const userId = params.get('userId') ?? undefined;
  const [eventType, setEventType] = useState('');
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const rangeInvalid = from !== '' && to !== '' && to < from;

  const filter = useMemo<AuditFilter>(
    () => ({
      userId,
      eventType: eventType || undefined,
      suspiciousOnly,
      from: from ? startOfDayIso(from) : undefined,
      to: to ? endOfDayIso(to) : undefined,
    }),
    [userId, eventType, suspiciousOnly, from, to],
  );
  const logs = useAuditLogs(rangeInvalid ? { ...filter, from: undefined, to: undefined } : filter, page);
  const types = useAuditEventTypes();
  const filtered = Boolean(userId || eventType || suspiciousOnly || from || to);

  // The person's name, taken from any entry that shows it, else their id.
  const who = logs.data?.items.find((l) => l.userId === userId);
  const whoLabel = who?.userName || who?.userEmail || userId;

  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const clear = () => {
    setEventType('');
    setSuspiciousOnly(false);
    setFrom('');
    setTo('');
    setPage(1);
    setParams({});
  };

  return (
    <div className="stack-lg">
      <div>
        <h2>{t('admin.audit.title')}</h2>
        <p className="muted">{t('admin.audit.subtitle')}</p>
      </div>

      <div className="filters">
        <SelectField label={t('admin.audit.filters.type')} value={eventType} onChange={(e) => change(setEventType)(e.target.value)}>
          <option value="">{t('admin.audit.filters.allTypes')}</option>
          {types.data?.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </SelectField>
        <TextField label={t('admin.audit.filters.from')} type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} />
        <TextField label={t('admin.audit.filters.to')} type="date" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} />
        <CheckField label={t('admin.audit.filters.suspicious')} checked={suspiciousOnly} onChange={(e) => change(setSuspiciousOnly)(e.target.checked)} />
        {filtered && (
          <Button variant="ghost" onClick={clear}>
            {t('admin.audit.filters.clear')}
          </Button>
        )}
      </div>
      {rangeInvalid && <p className="field-error">{t('validation.dateRange')}</p>}
      {userId && (
        <p className="muted">
          {t('admin.audit.filteredBy', { who: whoLabel })}{' '}
          <button type="button" className="link-btn" onClick={() => { setParams({}); setPage(1); }}>
            {t('admin.audit.clearPerson')}
          </button>
        </p>
      )}

      {logs.isPending ? (
        <ListSkeleton rows={4} />
      ) : logs.isError ? (
        <ErrorState message={errorMessage(logs.error, t)} onRetry={() => void logs.refetch()} />
      ) : logs.data.items.length === 0 ? (
        <EmptyState icon={<ScrollText size={26} />} title={t('admin.audit.empty.title')} body={t('admin.audit.empty.body')} />
      ) : (
        <>
          <p className="muted" aria-live="polite">
            {t('admin.audit.total', { count: logs.data.totalCount })}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t('admin.audit.cols.when')}</th>
                  <th scope="col">{t('admin.audit.cols.event')}</th>
                  <th scope="col">{t('admin.audit.cols.person')}</th>
                  <th scope="col">{t('admin.audit.cols.from')}</th>
                  <th scope="col">{t('admin.audit.cols.details')}</th>
                </tr>
              </thead>
              <tbody>
                {logs.data.items.map((l) => (
                  <tr key={l.id}>
                    <td>{fmt.dateTime(l.createdAt)}</td>
                    <td>
                      <span className={l.isSuspicious ? 'badge badge-danger' : 'badge badge-viewer'}>
                        {l.isSuspicious && <TriangleAlert size={12} aria-hidden="true" />}
                        {l.eventType}
                      </span>
                      {l.isSuspicious && <span className="sr-only"> {t('admin.audit.suspiciousBadge')}</span>}
                    </td>
                    <td>
                      {l.userId ? (
                        <>
                          <strong>{l.userName || l.userEmail}</strong>
                          {l.userName && <div className="muted">{l.userEmail}</div>}
                        </>
                      ) : (
                        <span className="muted">{t('admin.audit.unknownPerson')}</span>
                      )}
                    </td>
                    <td dir="ltr" className="muted">
                      {l.ipAddress ?? ''}
                    </td>
                    <td>
                      {l.details ? (
                        <details className="audit-details">
                          <summary>{t('admin.audit.cols.details')}</summary>
                          <pre dir="ltr">{prettyDetails(l.details)}</pre>
                          {l.userAgent && (
                            <p className="muted" dir="ltr">
                              {l.userAgent}
                            </p>
                          )}
                        </details>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={logs.data.page} totalPages={logs.data.totalPages} onPage={setPage} />
        </>
      )}
    </div>
  );
}
