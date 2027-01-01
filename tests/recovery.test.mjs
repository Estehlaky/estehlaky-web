import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/api/errors.ts';
import { checked, directory, history, messageId, propertyAccess, roomId, rooms } from '../src/features/chat/contracts.ts';
import { newId } from '../src/lib/newId.ts';

test('a successful create needs a real ID before navigation or clearing the draft', () => {
  const good = newId();
  assert.equal(checked(roomId, good, true), good);
  assert.equal(checked(messageId, 123, true), 123);
  for (const bad of [null, undefined, '00000000-0000-0000-0000-000000000000', '../admin', {}, []]) {
    assert.throws(() => checked(roomId, bad, true), e =>
      e instanceof ApiError && e.uncertain && e.failure === 'response' && !e.message.includes('admin'));
  }
  assert.throws(() => checked(messageId, null, true), e => e.uncertain);
});

test('malformed chat reads fail before reaching React with no private payload in the error', () => {
  for (const schema of [directory, history, rooms, propertyAccess]) {
    for (const bad of [null, {}, { items: null }, { messages: ['private-fixture'] }]) {
      assert.throws(() => checked(schema, bad), e =>
        e instanceof ApiError && e.failure === 'response' && !e.uncertain && !e.message.includes('private-fixture'));
    }
  }
});

test('history supports file-only messages and missing optional receipt lists', () => {
  const data = checked(history, {
    participants: [], actions: ['ReadChat'], more: false, lastRead: 0, muted: false,
    messages: [{ id: 1, senderId: newId(), sentAt: new Date().toISOString(), pinned: false,
      body: null, file: { name: 'sample.pdf', size: 40 } }],
  });
  assert.equal(data.messages[0].body, '');
  assert.deepEqual(data.messages[0].readBy, []);
  assert.deepEqual(data.messages[0].reactions, []);
});

test('newId uses secure random bytes when the browser has no randomUUID', () => {
  const older = { getRandomValues: array => crypto.getRandomValues(array) };
  const id = newId(older);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(id, newId(older));
});
