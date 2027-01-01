import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { QueryClient } from '@tanstack/react-query';
import { transport } from '../src/api/transport.ts';
import { canDisplay, catalogPolicy, closedRange, reportPolicy, tariffAffected } from '../src/api/readPolicy.ts';
import { ApiError } from '../src/api/errors.ts';

const url = 'https://example.test/api/v1/electricity/tariffs';
const body = '{"success":true, "data":{"name":"تعريفة", "value":1.00}}';
const tag = 'W/"' + createHash('sha256').update(body).digest('hex') + '"';
const result = (text = body, etag = tag) => new Response(text, { headers: { ETag: etag } });
const same = () => new Response(null, { status: 304, headers: { ETag: tag } });
function setup(t) {
  const requests = [], responses = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(new Headers(init.headers).get('If-None-Match'));
    return responses.shift()();
  });
  const controller = new AbortController();
  const read = (path = url, language = 'ar', session = controller.signal, signal) =>
    transport(path, { method: 'GET', headers: { 'Accept-Language': language } }, { delivery: 'read', session, signal });
  return { requests, responses, read, controller };
}

test('a verified original Arabic JSON payload survives UI mutation and a 304', async t => {
  const { read, responses, requests } = setup(t);
  responses.push(result, same, same);
  const initial = await read();
  initial.data.name = 'edited';
  assert.deepEqual(await read(), JSON.parse(body));
  assert.deepEqual(await read(), JSON.parse(body));
  assert.deepEqual(requests, [null, tag, tag]);
});

test('a wrong fingerprint or unusable 304 cannot restore a stale object', async t => {
  const { read, responses, requests } = setup(t);
  responses.push(() => result(body + ' '), result, () => new Response(null, { status: 304 }), result);
  await read();
  await read();
  assert.deepEqual(await read(), JSON.parse(body));
  assert.deepEqual(requests, [null, null, tag, null]);
});

test('session, language, query filters and non-catalog paths are isolated', async t => {
  const { read, responses, requests, controller } = setup(t);
  responses.push(result, result, result, result, result, result);
  await read();
  await read(url, 'en');
  await read(url + '?category=Commercial');
  const chat = 'https://example.test/api/v1/chat/conversations';
  await read(chat);
  await read(chat);
  controller.abort();
  await assert.rejects(read(), { name: 'AbortError' });
  await read(url, 'ar', new AbortController().signal);
  assert.deepEqual(requests, Array(6).fill(null));
});

test('access rejection drops the old copy and aborted responses are never retained', async t => {
  const { read, responses, requests } = setup(t);
  const abort = new AbortController();
  responses.push(result, () => new Response('{}', { status: 403 }), () => { abort.abort(); return result(); }, result);
  await read();
  await assert.rejects(read(), { status: 403 });
  await assert.rejects(read(url, 'ar', undefined, abort.signal), { name: 'AbortError' });
  await read();
  assert.deepEqual(requests, [null, tag, null, null]);
  for (const s of [401, 403, 404, 410]) assert.equal(canDisplay({ error: new ApiError(s) }), false);
  assert.equal(canDisplay({ error: new ApiError(0) }), true);
});

test('the catalog is lazy, fresh for one day and invalidation overrides that window', async () => {
  const client = new QueryClient();
  let calls = 0;
  const queryKey = ['tariffs', 'list', 'water'];
  const load = () => client.fetchQuery({ ...catalogPolicy, queryKey, queryFn: async () => ++calls });
  try {
    assert.equal(calls, 0);
    assert.equal(await load(), 1);
    assert.equal(await load(), 1);
    assert.equal(catalogPolicy.staleTime, 86_400_000);
    client.setQueryData(queryKey, 1, { updatedAt: Date.now() - 86_400_001 });
    assert.equal(await load(), 2);
    await client.invalidateQueries({ predicate: q => tariffAffected(q.queryKey, 'water') });
    assert.equal(await load(), 3);
    assert.equal(tariffAffected(queryKey, 'electricity'), false);
    assert.equal(tariffAffected(['volume', 'gas', 'analytics'], 'gas'), true);
    assert.equal(tariffAffected(['electricity', 'meter', 'id', 'analytics'], 'electricity'), true);
    assert.equal(tariffAffected(['chat', 'private'], 'water'), false);
    assert.equal(tariffAffected(['advice', 'id'], 'gas'), true);
    assert.equal(tariffAffected(['budgets', 'id'], 'gas'), true);
    assert.equal(closedRange({ from: '2023-01-01', to: '2023-01-31' }), true);
    assert.equal(closedRange(), false);
    assert.equal(reportPolicy(true).refetchOnMount, 'always');
  } finally { client.clear(); }
});

test('returning late in the day keeps the original deadline and an error does not cause a retry loop', t => {
  const now = 1740000000000;
  t.mock.method(Date, 'now', () => now);
  const state = { dataUpdatedAt: now - 23 * 3600000, status: 'success' };
  assert.equal(catalogPolicy.refetchInterval({ state }), 3600000);
  assert.equal(catalogPolicy.refetchInterval({ state: { ...state, status: 'error' } }), false);
});

test('published rate previews exclude free text, credentials, identity and audit metadata', async () => {
  const { publicRates } = await import('../src/features/tariffs/snapshot.ts');
  const row = {
    id: '5ae84111-6412-4375-8ac6-e61410aa1200', category: 'Household', billingMode: 'Prepaid',
    effectiveFrom: '2026-01-01T00:00:00Z', createdAt: '2025-12-31T22:00:00+00:00', isVerified: true,
    name: 'private', note: 'private', verifiedByUserId: 'private', createdByUserId: 'private',
    tiers: [{ order: 1, fromKwh: 0, upToKwh: 50, pricePerKwh: 1, serviceFee: 0, pricedFromKwh: 0, token: 'private' }],
  };
  const result = publicRates([row], Date.now());
  assert.equal(result.rates[0].tiers[0].pricePerKwh, 1);
  assert.equal(JSON.stringify(result).includes('private'), false);
  assert.equal(publicRates([{ ...row, tiers: [{}] }], Date.now()), undefined);
  assert.equal(publicRates([{ ...row, category: 'anything' }], Date.now()), undefined);
});

test('application administrators cannot create the protected role by changing its casing', async () => {
  const { roleNameProblem } = await import('../src/lib/roleName.ts');
  assert.equal(roleNameProblem(' SyStEmAdMINistrator '), 'reserved');
});
