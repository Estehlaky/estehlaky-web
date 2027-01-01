import type { Message } from './contracts.ts';

export function receiptState(message: Pick<Message, 'recipientCount' | 'deliveredBy' | 'readBy'>) {
  const { recipientCount, deliveredBy, readBy } = message;
  // Older servers provide only readBy. Do not infer a group total from a partial list.
  if (recipientCount === undefined) return readBy.length ? 'read' : 'sent';
  if (recipientCount === 0) return 'sent';
  if (readBy.length === recipientCount) return 'read';
  return deliveredBy.length === recipientCount ? 'delivered' : 'sent';
}

// Read implies delivery. Only acknowledge inbound IDs on the page that was actually downloaded.
export function pendingReceipts(
  messages: readonly Pick<Message, 'senderId' | 'id' | 'deliveredToMe' | 'readByMe'>[],
  user: string, visible: ReadonlySet<number>, foreground: boolean,
) {
  const deliveredIds: number[] = [];
  const readIds: number[] = [];
  for (const message of messages) {
    if (message.senderId === user || message.readByMe || message.deliveredToMe === undefined) continue;
    if (foreground && visible.has(message.id)) readIds.push(message.id);
    else if (!message.deliveredToMe) deliveredIds.push(message.id);
  }
  return { deliveredIds, readIds };
}
