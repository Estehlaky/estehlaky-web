import { useQuery } from '@tanstack/react-query';
import { meApi } from '@/api/me';

export const meKeys = {
  twoFactor: ['me', '2fa'] as const,
  sessions: ['me', 'sessions'] as const,
};

export const useTwoFactorStatus = () => useQuery({ queryKey: meKeys.twoFactor, queryFn: () => meApi.twoFactorStatus() });
export const useSessions = () => useQuery({ queryKey: meKeys.sessions, queryFn: () => meApi.sessions() });
