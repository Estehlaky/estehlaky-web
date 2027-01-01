import { isModuleFetchFailure } from '@/api/pageLoad';
import { reportFailure } from '@/performance/failures';
import { useRouteError } from 'react-router-dom';
import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WifiOff, RefreshCw } from 'lucide-react';
import { connectionState, retryEvent, setUnavailable, subscribeConnection } from '@/api/connection';
import { isTransient } from '@/api/errors';
import { ErrorState } from '@/components/ui/feedback';
import './connection.css';

export function ConnectionStatus() {
  const state = useSyncExternalStore(subscribeConnection, connectionState);
  const client = useQueryClient();
  const { t, i18n } = useTranslation();
  if (state === 'online') return null;
  const ar = i18n.language === 'ar';
  const messages = {
    offline: ar ? 'لا يوجد اتصال. قد تكون البيانات قديمة. لن تُرسل التغييرات تلقائياً.' : 'Offline. Data may be out of date. Changes won’t be sent automatically.',
    unavailable: ar ? 'تعذّر الوصول إلى الخادم. قد تكون البيانات قديمة.' : 'Cannot reach the server. Data may be out of date.',
    slow: ar ? 'الاتصال بطيء. ما زال الطلب قيد التنفيذ.' : 'Slow connection. Your request is still in progress.',
    reconnecting: ar ? 'جارٍ استعادة الاتصال. قد تتأخر الرسائل والإشعارات.' : 'Reconnecting. Messages and notifications may be delayed.',
  };
  const retry = () => {
    setUnavailable(false);
    window.dispatchEvent(new Event(retryEvent));
    void client.refetchQueries({ type: 'active', predicate: (q) => isTransient(q.state.error) }, { cancelRefetch: false });
  };
  return (
    <div className="connection-status" role="status" data-connection={state}>
      <WifiOff size={17} aria-hidden="true" />
      <span>{messages[state]}</span>
      {(state === 'unavailable' || state === 'reconnecting') && (
        <button type="button" onClick={retry}><RefreshCw size={14} aria-hidden="true" />{t('common.retry')}</button>
      )}
    </div>
  );
}

export function RouteFailure() {
  const error = useRouteError();
  useEffect(() => reportFailure('Route', error), [error]);
  const { t, i18n } = useTranslation();
  const message = isModuleFetchFailure(error)
    ? i18n.language === 'ar'
      ? 'تعذّر تحميل ملفات الصفحة. تأكّد من الاتصال ثم أعد تحميل الصفحة.'
      : 'Page files could not be loaded. Check your connection and reload the page.'
    : t('errors.reloadPage');
  const state = useSyncExternalStore(subscribeConnection, connectionState);
  return (
    <div className="connection-recovery">
      <ErrorState message={message} onRetry={state === 'offline' ? undefined : () => location.reload()} />
    </div>
  );
}
