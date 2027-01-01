import { request } from './client';
import { getDeviceId } from './tokens';

export type Notice = {
  id: string;
  title: string;
  body: string;
  kind: string;
  priority: string;
  link?: string | null;
  createdAt: string;
  readAt: string | null;
  propertyId: string | null;
  meterId: string | null;
};
export type Limits = { warningDays: number | null; criticalDays: number | null };
export type Rule = Limits & { muted: boolean; budget: number | null };
export type ScopeResource = {
  id: string; propertyId: string; propertyName: string; label: string;
  utility: 'Property' | 'Electricity' | 'Water' | 'Gas';
};
export type Scopes = {
  items: ScopeResource[];
  selected: ScopeResource | null;
  hasMore: boolean;
  rules: (Rule & { resourceId: string })[];
};
export type Settings = {
  predictions: boolean;
  property: boolean;
  security: boolean;
  announcements: boolean;
  push: boolean;
  warningDays: number;
  criticalDays: number;
  quietStart: number | null;
  quietEnd: number | null;
  summary: string;
  canSend: boolean;
  isAdmin: boolean;
};
const inbox = '/api/v1/notifications';
export const notices = {
  count: (signal?: AbortSignal) => request<{ count: number }>(inbox + '/unread-count', { signal }),
  list: (page: number, unread: boolean, signal?: AbortSignal) =>
    request<{ items: Notice[]; totalCount: number }>(inbox + '?page=' + page + '&pageSize=15&unreadOnly=' + unread, { signal }),
  get: (id: string, signal?: AbortSignal) => request<Notice>(inbox + '/' + id, { signal }),
  read: (id: string) => request<void>(inbox + '/' + id + '/read', { method: 'PATCH' }),
  readAll: () => request<void>(inbox + '/read-all', { method: 'PATCH' }),
  dismiss: (id: string) => request<void>(inbox + '/' + id, { method: 'DELETE' }),
  settings: (signal?: AbortSignal) => request<Settings>(inbox + '/preferences', { signal }),
  save: (body: Omit<Settings, 'canSend' | 'isAdmin'>) =>
    request<void>(inbox + '/preferences', { method: 'PUT', body }),
  scopes: (selectedId?: string, term = '', page = 1, signal?: AbortSignal) =>
    request<Scopes>(inbox + '/scopes', { method: 'POST', body: { selectedId, term, page }, signal }),
  rule: (id: string, body: Rule) => request<void>(inbox + '/scopes/' + id, { method: 'PUT', body }),
  reset: (id: string) => request<void>(inbox + '/scopes/' + id, { method: 'DELETE' }),
  registerDevice: (token: string) =>
    request<void>(inbox + '/devices/' + getDeviceId(), { method: 'PUT', body: { token } }),
  unregisterDevice: () => request<void>(inbox + '/devices/' + getDeviceId(), { method: 'DELETE' }),
};

export type Copy = { title: string; body: string; arabicTitle: string | null; arabicBody: string | null };
export type Template = Copy & { id: string; name: string };
export type Recipient = { id: string; fullName: string | null };
export type Campaign = {
  id: string;
  title: string;
  state: string;
  scheduledAt: string;
  sentAt: string | null;
  recipients: number;
  read: number;
  readPercent: number;
  pushSent: number;
  pushFailed: number;
};
export type Message = Copy & {
  requestId: string;
  priority: string;
  link: string | null;
  scheduledAt: string | null;
  role?: string;
  meterType?: string;
  userIds?: string[];
  allUsers?: boolean;
};
const sender = '/api/v1/announcements';
export function announcements(admin: boolean) {
  const path = admin ? '/api/v1/admin/notifications' : sender;
  return {
    recipients: (term: string, signal: AbortSignal) =>
      request<{ items: Recipient[] }>(sender + '/recipients?search=' + encodeURIComponent(term), { signal }),
    send: (body: Message) => request<{ requestId: string; recipients: number }>(path, { method: 'POST', body }),
    history: (page: number) => request<Campaign[]>(path + '?page=' + page),
    cancel: (id: string) => request<void>(path + '/' + id, { method: 'DELETE' }),
    templates: () => request<Template[]>(path + '/templates'),
    store: (body: Copy & { name: string }) => request<Template>(path + '/templates', { method: 'POST', body }),
    remove: (id: string) => request<void>(path + '/templates/' + id, { method: 'DELETE' }),
  };
}
