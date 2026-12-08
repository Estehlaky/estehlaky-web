import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Monitor, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { meApi } from '@/api/me';
import { getDeviceId } from '@/api/tokens';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { describeUserAgent } from '@/lib/userAgent';
import { meKeys, useSessions } from './queries';

export function DevicesTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const fmt = useFormat();
  const client = useQueryClient();
  const { signOut } = useAuth();
  const sessions = useSessions();
  const deviceId = getDeviceId();
  const [confirmAll, setConfirmAll] = useState(false);

  const revoke = useMutation({
    mutationFn: (id: string) => meApi.revokeSession(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: meKeys.sessions });
      toast.success(t('devices.signedOut'));
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const revokeAll = useMutation({
    mutationFn: () => authApi.logoutAll(),
    onSuccess: async () => {
      setConfirmAll(false);
      await signOut(false);
    },
  });

  if (sessions.isPending) return <ListSkeleton rows={2} />;
  if (sessions.isError) return <ErrorState message={errorMessage(sessions.error, t)} onRetry={() => void sessions.refetch()} />;

  return (
    <div className="stack-lg">
      <section>
        <h2 className="section-title">{t('devices.title')}</h2>
        <ul className="panel panel-flush rows">
          {sessions.data.map((s) => {
            const info = describeUserAgent(s.userAgent);
            const current = s.deviceId !== null && s.deviceId === deviceId;
            const name =
              info.browser && info.os
                ? t('devices.browserOn', { browser: info.browser, os: info.os })
                : (info.browser ?? info.os ?? t('devices.unknown'));
            const Icon = info.mobile ? Smartphone : Monitor;
            return (
              <li key={s.id} className="row-item">
                <span className="device-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div className="row-main">
                  <div className="row">
                    <strong>{name}</strong>
                    {current && <span className="tag">{t('devices.thisDevice')}</span>}
                  </div>
                  <span className="muted">
                    {s.ipAddress && (
                      <>
                        <bdi dir="ltr">{s.ipAddress}</bdi>
                        {' - '}
                      </>
                    )}
                    {t('devices.lastActive', { when: fmt.relative(s.lastActiveAt) })}
                  </span>
                </div>
                {!current && (
                  <Button variant="ghost" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(s.id)}>
                    {t('devices.signOut')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel">
        <div className="setting-row">
          <div>
            <h2>{t('devices.allTitle')}</h2>
            <p className="muted">{t('devices.allBody')}</p>
          </div>
          <Button variant="secondary" onClick={() => setConfirmAll(true)}>
            {t('devices.allAction')}
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmAll}
        onClose={() => {
          revokeAll.reset();
          setConfirmAll(false);
        }}
        onConfirm={() => revokeAll.mutate()}
        title={t('devices.allConfirmTitle')}
        description={t('devices.allConfirmBody')}
        confirmLabel={t('devices.allAction')}
        tone="danger"
        loading={revokeAll.isPending}
        error={revokeAll.isError ? errorMessage(revokeAll.error, t) : null}
      />
    </div>
  );
}
