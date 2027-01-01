import { queryOptions, useQuery } from '@tanstack/react-query';
import { request } from '@/api/client';
import { useUser } from '@/auth/AuthContext';

import { checked, rooms as listingSchema } from './contracts';
export type { Conversation } from './contracts';

export const conversations = '/api/v1/chat/conversations';
function listing(
  userId: string,
  page = 1,
  id?: string,
  filter: 'all' | 'groups' | 'requests' = 'all',
) {
  return queryOptions({
    queryKey: ['chat', 'private', userId, 'list', page, id, filter],
    retry: false,
    refetchInterval: 30000,
    staleTime: 10000,
    queryFn: async ({ signal }) => {
      // Avoid starting a network read for a discarded Strict Mode mount.
      await Promise.resolve();
      signal.throwIfAborted();
      return checked(listingSchema, await request(
        conversations + '?page=' + page + '&filter=' + filter + (id ? '&id=' + encodeURIComponent(id) : ''),
        { signal },
      ));
    },
  });
}

export function useConversations(
  page = 1,
  id?: string,
  enabled = true,
  filter: 'all' | 'groups' | 'requests' = 'all',
) {
  const user = useUser();
  return useQuery({ ...listing(user.id, page, id, filter), enabled });
}
