import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canInvite,
  invitees,
  recipientBatch,
  searchReady,
  validAttachment,
} from '../src/features/chat/rules.ts';
import { internalLink } from '../src/features/updates/helpers.ts';

const me = '0ded89f9-fbae-44e2-a61c-8b65730ce05d';
const other = '8e061021-985c-4903-87f7-9f37ab92e8ca';
const room = '9aac2646-aaf2-4609-b823-f5ac5e48fbef';

test('Chat IDs accept Arabic commas and ignore duplicate recipients', () => {
  assert.deepEqual(invitees(other + '، ' + other.toUpperCase() + ',\n' + me), [other, me]);
  assert.ok(canInvite([other], me, true));
  assert.ok(!canInvite([me], me, true));
  assert.ok(!canInvite([other, room], me, true));
  assert.ok(canInvite([], me, false));
  assert.ok(!canInvite([], me, true));
  assert.ok(!canInvite(['someone'], me, false));
  const people = Array.from({ length: 50 }, () => crypto.randomUUID());
  assert.ok(canInvite(people.slice(1), me, false));
  assert.ok(!canInvite(people, me, false));
});

test('Attachment controls check extension, filename and the 5 MiB limit', () => {
  const size = 5 * 1024 * 1024;
  for (const name of ['إيصال.pdf', 'file.JpEg', 'water.PNG', 'bill.jpg']) {
    assert.ok(validAttachment({ name, size }));
    assert.ok(!validAttachment({ name, size: size + 1 }));
    assert.ok(!validAttachment({ name, size: 0 }));
  }
  for (const name of ['image.png.exe', 'a'.repeat(125) + '.jpg', 'fake\u202efile.pdf']) {
    assert.ok(!validAttachment({ name, size }));
  }
});

test('Chat push links open the correct conversation or property room', () => {
  for (const link of ['/messages/' + room, '/properties/' + me + '/chat?room=' + room])
    assert.equal(internalLink(link), link);
  for (const link of ['//messages/' + room, '/messages/../api', '/messages?to=' + other])
    assert.equal(internalLink(link), null);
});

test('People search waits for two meaningful characters and respects the API size limit', () => {
  for (const value of [' ', ' Z ', 'a'.repeat(257)]) assert.equal(searchReady(value), false);
  for (const value of [' مي ', 'Smith', '+965 1234 5678', 'person@example.test', other])
    assert.ok(searchReady(value));
});

test('Group selection skips duplicates, enforces remaining seats and rejects malformed lists', () => {
  assert.deepEqual(recipientBatch(other + '، ' + room + ', ' + room.toUpperCase(), [other], me, 1), [room]);
  assert.deepEqual(recipientBatch(other + ' ' + room, [], me, 1), []);
  assert.deepEqual(recipientBatch(other + ' ' + me, [], me, 2), []);
  assert.deepEqual(recipientBatch(other + ', incomplete', [], me, 2), []);
  assert.deepEqual(recipientBatch(other, [other], me, 2), []);
});

import { pendingReceipts, receiptState } from '../src/features/chat/receipts.ts';

test('outgoing ticks require all eligible recipients and never assume an empty group read', () => {
  const state = (recipientCount, deliveredBy, readBy) => receiptState({ recipientCount, deliveredBy, readBy });
  assert.equal(state(0, [], []), 'sent');
  assert.equal(state(1, [], []), 'sent');
  assert.equal(state(1, ['a'], []), 'delivered');
  assert.equal(state(1, ['a'], ['a']), 'read');
  assert.equal(state(2, ['a'], ['a']), 'sent');
  assert.equal(state(2, ['a', 'b'], ['a']), 'delivered');
  assert.equal(state(2, ['a', 'b'], ['a', 'b']), 'read');
});

test('background delivery, visible reads, pagination gaps and two devices remain distinct', () => {
  const msg = { senderId: 'peer', deliveredToMe: false, readByMe: false };
  const page = [
    { ...msg, id: 51 }, { ...msg, id: 52, senderId: 'me' },
    { ...msg, id: 53, deliveredToMe: true }, { ...msg, id: 54, readByMe: true },
    { ...msg, id: 55 }, { ...msg, id: 56, deliveredToMe: undefined },
  ];
  const visible = new Set([1, 52, 53, 54, 55, 56]);
  assert.deepEqual(pendingReceipts(page, 'me', visible, false), { deliveredIds: [51, 55], readIds: [] });
  assert.deepEqual(pendingReceipts(page, 'me', visible, true), { deliveredIds: [51], readIds: [53, 55] });
});
