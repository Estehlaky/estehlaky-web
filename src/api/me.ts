import { request } from './client';
import { getDeviceId } from './tokens';
import type { ProfileUpdateResult, SessionDto, TwoFactorStatusDto, UpdateProfileInput, UserDto } from './types';

const post = <T = void>(path: string, body?: unknown) => request<T>(`/api/v1/me${path}`, { method: 'POST', body });

export const meApi = {
  /** The signed-in user. Used at startup to confirm a restored access token without spending a refresh. */
  get: (opts: { refreshOn401?: boolean } = {}) => request<UserDto>('/api/v1/me', opts),

  /**
   * Null fields are left unchanged; an empty string clears a value. `language` is required by the API.
   * The deviceId keeps this browser recognisable in the Devices list.
   */
  updateProfile: (input: UpdateProfileInput) =>
    request<ProfileUpdateResult>('/api/v1/me/profile', { method: 'PUT', body: { ...input, deviceId: getDeviceId() } }),

  twoFactorStatus: () => request<TwoFactorStatusDto>('/api/v1/me/2fa'),
  enableTwoFactor: () => post('/2fa/enable'),
  disableTwoFactor: (password: string | null) => post('/2fa/disable', { password }),

  sessions: () => request<SessionDto[]>('/api/v1/me/sessions'),
  revokeSession: (id: string) => request<void>(`/api/v1/me/sessions/${id}`, { method: 'DELETE' }),

  deleteAccount: (password: string | null) => post('/delete', { password }),

  startEmailChange: (newEmail: string, currentPassword: string | null) =>
    post('/email/change', { newEmail, currentPassword }),
  confirmEmailChange: (newEmail: string, code: string) => post('/email/confirm', { newEmail, code }),

  requestEmailConfirmation: () => post('/request-email-confirmation'),
  verifyEmail: (otp: string) => post('/verify-email', { otp }),
  requestPhoneConfirmation: () => post('/request-phone-confirmation'),
  verifyPhone: (otp: string) => post('/verify-phone', { otp }),
};
