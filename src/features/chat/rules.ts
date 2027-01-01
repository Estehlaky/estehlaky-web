export const chatId = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export function invitees(value: string) {
  return Array.from(
    new Set(
      value
        .toLowerCase()
        .split(/[,،\s]+/)
        .filter(Boolean),
    ),
  );
}

export function canInvite(ids: string[], userId: string, direct: boolean) {
  return (
    (direct ? ids.length === 1 : ids.length <= 49) &&
    ids.every(
      (id) => chatId.test(id) && id !== userId.toLowerCase() && id !== '00000000-0000-0000-0000-000000000000',
    )
  );
}

export function validAttachment(file: Pick<File, 'name' | 'size'>) {
  return (
    file.size > 0 &&
    file.size <= 5 * 1024 * 1024 &&
    file.name.length <= 128 &&
    !/[\p{Cc}\p{Cf}]/u.test(file.name) &&
    /\.(jpe?g|png|pdf)$/i.test(file.name)
  );
}

export function recipientBatch(value: string, existing: string[], me: string, capacity: number) {
  const ids = invitees(value).filter((id) => !existing.includes(id));
  if (!ids.length || ids.length > capacity || !canInvite(ids, me, false)) return [];
  return ids;
}

export function searchReady(query: string) {
  return query.trim().length >= 2 && query.trim().length <= 256;
}
