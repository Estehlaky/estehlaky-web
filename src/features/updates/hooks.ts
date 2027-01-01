import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notices } from '@/api/updates';
import { badgesChanged, type Badges } from './badges';
import { connectUpdates } from './live';
import { useUser } from '@/auth/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/api/errors';
import { errorMessage } from '@/lib/errorMessage';

export function useText() {
  const { i18n } = useTranslation();
  return (en: string, ar: string) => (i18n.language === 'ar' ? ar : en);
}
export const useSettings = () =>
  useQuery({ queryKey: ['notice-settings'], queryFn: ({ signal }) => notices.settings(signal), staleTime: 0, refetchInterval: 60000 });
export const useScopes = (enabled = true, selectedId?: string) => useQuery({
  enabled, queryKey: ['notice-scopes', 'selected', selectedId],
  queryFn: ({ signal }) => notices.scopes(selectedId, '', 1, signal),
  staleTime: 30_000,
});
export function useAction(inlineError = false) {
  const toast = useToast();
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; keys: string[]; success?: string; done?: () => void }) =>
      run(),
    onSuccess: (_, action) => {
      for (const key of action.keys) void client.invalidateQueries({ queryKey: [key] });
      if (action.keys.some(key => key === 'inbox' || key === 'chat'))
        window.dispatchEvent(new Event(badgesChanged));
      if (action.success) toast.success(action.success);
      action.done?.();
    },
    onError: (err) => {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof ApiError && err.status === 403)
        void client.invalidateQueries({ queryKey: ['notice-settings'] });
      if (!inlineError) toast.error(errorMessage(err, t));
    },
  });
}
export function useInbox(page = 1, unread = false) {
  return useQuery({
    queryKey: ['inbox', page, unread],
    queryFn: ({ signal }) => notices.list(page, unread, signal),
    refetchInterval: 60000,
  });
}
export function useBadges() {
  const { id } = useUser();
  const client = useQueryClient();
  const [snapshot, set] = useState<Badges & { owner: string }>();
  useEffect(() => connectUpdates(client, id, pair => set({ ...pair, owner: id })), [client, id]);
  return snapshot?.owner === id ? snapshot : { count: 0, waiting: 0 };
}
