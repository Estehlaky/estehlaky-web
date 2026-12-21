import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notices } from '@/api/updates';
import { tokens } from '@/api/tokens';
import { env } from '@/config/env';
import { useUser } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/api/errors';
import { errorMessage } from '@/lib/errorMessage';

export function useText() {
  const { i18n } = useTranslation();
  return (en: string, ar: string) => (i18n.language === 'ar' ? ar : en);
}
export const useSettings = () =>
  useQuery({ queryKey: ['notice-settings'], queryFn: notices.settings, staleTime: 0, refetchInterval: 60000 });
export const useScopes = () => useQuery({ queryKey: ['notice-scopes'], queryFn: notices.scopes, staleTime: 0 });
export function useAction() {
  const toast = useToast();
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; keys: string[]; success?: string; done?: () => void }) =>
      run(),
    onSuccess: (_, action) => {
      for (const key of action.keys) void client.invalidateQueries({ queryKey: [key] });
      if (action.success) toast.success(action.success);
      action.done?.();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 403)
        void client.invalidateQueries({ queryKey: ['notice-settings'] });
      toast.error(errorMessage(err, t));
    },
  });
}
export function useUnread() {
  const user = useUser();
  const client = useQueryClient();
  const count = useQuery({
    queryKey: ['inbox', 'count', user.id],
    queryFn: notices.count,
    refetchInterval: 60000,
    retry: false,
  });
  useEffect(() => {
    let closed = false;
    let stop: (() => void) | undefined;
    let timer: number | undefined;
    const refresh = () => {
      if (!closed) void client.invalidateQueries({ queryKey: ['inbox'] });
    };
    void import('@microsoft/signalr')
      .then(({ HubConnectionBuilder, HttpTransportType, LogLevel }) => {
        if (closed) return;
        // Long polling keeps the JWT in the Authorization header, including behind the Vite proxy.
        const hub = new HubConnectionBuilder()
          .withUrl(env.apiBaseUrl + '/hubs/notifications', {
            accessTokenFactory: () => tokens.access ?? '',
            transport: HttpTransportType.LongPolling,
            withCredentials: false,
          })
          .configureLogging(LogLevel.None)
          .withAutomaticReconnect()
          .build();
        const retry = () => {
          if (!closed) timer = window.setTimeout(start, 30000);
        };
        const start = () => {
          if (!closed) void hub.start().then(refresh).catch(retry);
        };
        hub.on('NotificationCreated', refresh);
        hub.onreconnected(refresh);
        hub.onclose(retry);
        stop = () => {
          void hub.stop();
        };
        start();
      })
      .catch(() => {
        /* Periodic refetch remains active if loading the hub fails. */
      });
    return () => {
      closed = true;
      window.clearTimeout(timer);
      stop?.();
    };
  }, [client, user.id]);
  return count.data?.count ?? 0;
}
