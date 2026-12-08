import { request } from './client';
import { normalizePhone } from '@/lib/phone';
import { getDeviceId } from './tokens';
import type { AuthResponseDto, Language, LoginResult } from './types';

/** Sign-in and recovery accept an email or a phone number in a single field. */
export function splitIdentifier(identifier: string): { email: string | null; phone: string | null } {
  const value = identifier.trim();
  return value.includes('@') ? { email: value, phone: null } : { email: null, phone: normalizePhone(value) };
}

const post = <T>(path: string, body?: unknown, auth = false) =>
  request<T>(`/api/v1/auth${path}`, { method: 'POST', body, auth });

export const authApi = {
  login: (identifier: string, password: string) =>
    post<LoginResult>('/login', { ...splitIdentifier(identifier), password, deviceId: getDeviceId() }),

  loginTwoFactor: (identifier: string, code: string, challengeId: string) => {
    const { email, phone } = splitIdentifier(identifier);
    return post<AuthResponseDto>('/login/2fa', {
      email: email ?? '',
      phone,
      twoFactorCode: code,
      challengeId,
      deviceId: getDeviceId(),
    });
  },

  register: (v: { fullName: string; email: string; phone?: string; password: string; language: Language }) =>
    post<AuthResponseDto>('/register', {
      email: v.email,
      password: v.password,
      fullName: v.fullName,
      phone: normalizePhone(v.phone ?? '') || null,
      language: v.language,
      deviceId: getDeviceId(),
    }),

  external: (provider: 'google' | 'microsoft', idToken: string, language: Language) =>
    post<LoginResult>(`/external/${provider}`, { idToken, language, deviceId: getDeviceId() }),

  forgotPassword: (identifier: string) => {
    const { email, phone } = splitIdentifier(identifier);
    return post<void>('/forgot-password', { email: email ?? '', phone });
  },

  resetPassword: (identifier: string, otp: string, newPassword: string) => {
    const { email, phone } = splitIdentifier(identifier);
    return post<void>('/reset-password', { email: email ?? '', phone, otp, newPassword });
  },

  changePassword: (currentPassword: string, newPassword: string) =>
    post<void>('/change-password', { currentPassword, newPassword }, true),

  /** No token is sent: the API reads the HttpOnly cookie, revokes the session and clears the cookie. */
  logout: () => post<void>('/logout', {}),
  logoutAll: () => post<void>('/logout-all', undefined, true),
};
