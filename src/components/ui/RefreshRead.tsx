import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { offline, subscribeConnection } from '@/api/connection';
import { ApiError } from '@/api/errors';
import { Button } from './Button';

interface ReadState {
  dataUpdatedAt: number;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

export function RefreshRead({ query, related }: { query: ReadState; related?: ReadState }) {
  const { i18n } = useTranslation();
  const ar = i18n.dir() === 'rtl';
  const disconnected = useSyncExternalStore(subscribeConnection, offline);
  const busy = query.isFetching || related?.isFetching;
  if (!query.dataUpdatedAt) return null;
  const date = new Date(query.dataUpdatedAt);
  const when = new Intl.DateTimeFormat(i18n.language, {
    ...(date.toDateString() !== new Date().toDateString() ? { month: 'short', day: 'numeric' } : {}),
    hour: 'numeric', minute: '2-digit',
  }).format(date);
  const relatedFailed = related?.isError && !(related.error instanceof ApiError && related.error.status === 404);
  const label = disconnected ? (ar ? 'بدون اتصال' : 'Offline')
    : query.isError || relatedFailed ? (ar ? 'تعذّر التحديث' : 'Refresh failed')
    : (ar ? 'آخر تحقق' : 'Last checked');
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
      <small className="muted" role="status">
        {label} · <time dateTime={date.toISOString()}>{when}</time>
      </small>
      <Button variant="secondary" size="sm" icon={<RefreshCw size={14} aria-hidden />} loading={busy}
        disabled={disconnected} onClick={() => {
          void query.refetch();
          if (related) void related.refetch();
        }}>
        {ar ? 'تحديث' : 'Refresh'}
      </Button>
    </div>
  );
}
