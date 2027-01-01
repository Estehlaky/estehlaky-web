import { z } from 'zod';
import { ApiError } from '../../api/errors.ts';

const id = z.guid();
export const roomId = id.refine((value) => value !== '00000000-0000-0000-0000-000000000000');
const name = z.string().nullish().transform((value) => value ?? '');
const person = z.object({
  userId: id, name, saved: z.boolean(), roomId: roomId.nullish(), unverified: z.boolean(),
});
export type Person = z.infer<typeof person>;
export const directory = z.object({
  people: z.array(person),
  rooms: z.array(z.object({ id: roomId, name, direct: z.boolean(), invited: z.boolean() })),
  properties: z.array(z.object({ id, name, propertyId: id, propertyName: name })),
  more: z.boolean(),
});

const conversation = z.object({
  id: roomId, ownerId: id, direct: z.boolean(), name, invited: z.boolean(), pending: z.boolean(),
  unread: z.number(), activity: z.string().nullish(),
  people: z.array(z.object({ userId: id, name, joined: z.boolean() })),
});
export type Conversation = z.infer<typeof conversation>;
export const propertyAccess = z.object({
  rooms: z.array(z.object({ id, name, unread: z.number() })),
  actions: z.array(z.string()), editOwnRecord: z.boolean(),
});
export type Room = z.infer<typeof propertyAccess>['rooms'][number];
export const messageId = z.number().int().positive();
export const badge = z.object({ waiting: z.number() });
export const rooms = badge.extend({ items: z.array(conversation), more: z.boolean() });
const message = z.object({
  id: messageId, senderId: id, body: z.string().nullish().transform((body) => body ?? ''),
  sentAt: z.string().refine((date) => Number.isFinite(Date.parse(date))),
  editedAt: z.string().nullish(), pinned: z.boolean(),
  file: z.object({ name: z.string(), size: z.number() }).nullish(),
  reactions: z.array(z.object({ emoji: z.string(), count: z.number(), mine: z.boolean() })).default([]),
  readBy: z.array(id).default([]), deliveredBy: z.array(id).default([]),
  recipientCount: z.number().int().nonnegative().optional(),
  deliveredToMe: z.boolean().optional(), readByMe: z.boolean().optional(),
});
export type Message = z.infer<typeof message>;
export const history = z.object({
  messages: z.array(message).max(50), more: z.boolean(), actions: z.array(z.string()),
  participants: z.array(z.object({ id, name })), lastRead: z.number(), muted: z.boolean(),
});

// Reject incompatible data before it enters the query cache or becomes a navigation target.
// Never send Zod diagnostics (which can contain user input) to the logger.
export function checked<T>(schema: z.ZodType<T>, value: unknown, uncertain = false): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(0, { failure: 'response', uncertain });
  return parsed.data;
}
