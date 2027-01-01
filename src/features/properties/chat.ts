import { useQuery } from '@tanstack/react-query';
import { checked, propertyAccess } from '../chat/contracts';
import { request } from '@/api/client';
import { useUser } from '@/auth/AuthContext';

export const general = '00000000-0000-0000-0000-000000000000';
export const root = (id: string) => '/api/v1/properties/' + id + '/chat';
export type { Room } from '../chat/contracts';
export function useAccess(id: string) {
  const user = useUser();
  return useQuery({
    queryKey: ['chat', id, user.id],
    queryFn: async () => checked(propertyAccess, await request(root(id))),
    enabled: !!id,
    retry: false,
    refetchInterval: 30000,
  });
}
