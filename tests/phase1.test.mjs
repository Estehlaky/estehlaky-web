import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { pageGroup } from '../src/performance/pageGroup.ts';
import { invalidatePlanning } from '../src/api/derivedCache.ts';

test('browser metrics classify by screen without returning raw values', () => {
  assert.equal(pageGroup('/messages/123'), 'Messages');
  assert.equal(pageGroup('/properties/123/electricity/456'), 'Meters');
  assert.equal(pageGroup('/properties/123/water/456'), 'Meters');
  assert.equal(pageGroup('/properties/123/gas/456'), 'Meters');
  assert.equal(pageGroup('/properties/123/chat'), 'Messages');
  assert.equal(pageGroup('/properties/123/members'), 'Property');
  assert.equal(pageGroup('/properties'), 'Properties');
  assert.equal(pageGroup('/login'), 'Login');
  assert.equal(pageGroup('/auth/callback/microsoft?code=secret'), 'Other');
  assert.equal(pageGroup('/unknown/secret'), 'Other');
});

test('meter writes invalidate advice and aggregate budgets while leaving unrelated data fresh', async () => {
  const client = new QueryClient();
  const keys = [['budgets', 'house'], ['budgets', 'meter'], ['advice', 'meter'], ['advice', 'second'], ['notice-scopes'], ['inbox']];
  for (const key of keys) client.setQueryData(key, 1);
  const invalid = () => keys.map(key => client.getQueryState(key).isInvalidated);
  await invalidatePlanning(client, 'meter');
  assert.deepEqual(invalid(), [true, true, true, false, false, false]);
  await invalidatePlanning(client, undefined, true);
  assert.deepEqual(invalid(), [true, true, true, true, true, false]);
  client.clear();
});
