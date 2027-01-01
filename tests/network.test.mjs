import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transport, retryDelay } from '../src/api/transport.ts';
import { ApiError } from '../src/api/errors.ts';
import { connectionState, setUnavailable } from '../src/api/connection.ts';

const url = 'https://example.test/test';
function mock(t, handler) {
  const original = globalThis.fetch;
  const before = Object.getOwnPropertyDescriptor(navigator, 'onLine');
  const online = (value) => Object.defineProperty(navigator, 'onLine', { value, configurable: true });
  online(true);
  globalThis.fetch = handler;
  t.after(() => {
    globalThis.fetch = original;
    if (before) Object.defineProperty(navigator, 'onLine', before);
    else delete navigator.onLine;
    setUnavailable(false);
  });
  return online;
}
const ok = () => Response.json({ data: 1 });

test('backoff is bounded and respects retry instructions', () => {
  assert.equal(retryDelay('read', 503, 0, '3'), 3000);
  assert.equal(retryDelay('read', 429, 0, null), null);
  assert.equal(retryDelay('read', 429, 0, '60'), null);
  assert.equal(retryDelay('read', 503, 0, new Date(Date.now() + 90000).toUTCString()), null);
  assert.equal(retryDelay('read', 502, 2, null), null);
  assert.equal(retryDelay('keyed', 0, 1, null), null);
  for (const code of [400, 401, 403, 404, 409, 422])
    assert.equal(retryDelay('read', code, 0, null), null);
});

test('an interrupted read and a gateway error recover within two retries', async t => {
  let calls = 0;
  mock(t, async () => {
    if (++calls === 1) throw new TypeError('network');
    if (calls === 2) return new Response('', { status: 502 });
    return ok();
  });
  assert.deepEqual(await transport(url, {}, { delivery: 'read' }), { data: 1 });
  assert.equal(calls, 3);
});

test('no unprotected write, auth call or ephemeral event is retried', async t => {
  let calls = 0;
  mock(t, async () => { calls++; throw new TypeError('network'); });
  for (const delivery of ['write', 'auth', 'pulse']) {
    await assert.rejects(transport(url, { method: 'POST' }, { delivery }),
      e => e instanceof ApiError && e.uncertain === (delivery === 'write') && e.status === 0);
  }
  assert.equal(calls, 3);
});

test('a protected retry uses the exact same key and payload', async t => {
  const seen = [];
  mock(t, async (_, init) => {
    seen.push([init.headers['Idempotency-Key'], init.body]);
    if (seen.length === 1) throw new TypeError('lost acknowledgement');
    return ok();
  });
  const init = { method: 'POST', headers: { 'Idempotency-Key': 'test-key' }, body: '{"value":1}' };
  await transport(url, init, { delivery: 'keyed' });
  assert.equal(seen.length, 2);
  assert.deepEqual(seen[0], seen[1]);
});

test('offline actions fail locally and are not replayed when online', async t => {
  let calls = 0;
  const online = mock(t, async () => { calls++; return ok(); });
  online(false);
  assert.equal(connectionState(), 'offline');
  await assert.rejects(transport(url, { method: 'POST' }, { delivery: 'keyed' }),
    e => e.failure === 'offline' && !e.uncertain);
  online(true);
  assert.equal(calls, 0);
});

test('deadline covers the response stream after receiving headers', async t => {
  mock(t, async (_, { signal }) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"data":'));
      signal.addEventListener('abort', () => controller.error(signal.reason));
    },
  })));
  await assert.rejects(transport(url, { method: 'PATCH' }, { delivery: 'write', timeoutMs: 30 }),
    e => e.failure === 'timeout' && e.uncertain);
  assert.equal(connectionState(), 'unavailable');
});

test('superseded requests and old sessions cancel backoff without another call', async t => {
  let calls = 0;
  mock(t, async () => { calls++; return new Response(null, { status: 503 }); });
  for (const source of ['signal', 'session']) {
    const controller = new AbortController();
    const pending = transport(url, {}, { delivery: 'read', [source]: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await assert.rejects(pending, { name: 'AbortError' });
  }
  assert.equal(calls, 2);
  assert.equal(connectionState(), 'online');
});

test('partial JSON and HTML do not become successful writes or files', async t => {
  mock(t, async () => new Response('<html>login</html>', { headers: { 'Content-Type': 'text/html' } }));
  await assert.rejects(transport(url, {}, { delivery: 'read', download: true }), e => e.failure === 'response');
  await assert.rejects(transport(url, { method: 'POST' }, { delivery: 'write' }), e => e.failure === 'response' && e.uncertain);
});

test('upload interruption requires manual retry and keeps the original file intact', async t => {
  const body = new FormData();
  body.set('file', new Blob(['sample']), 'fixture.pdf');
  let calls = 0;
  mock(t, async () => { calls++; throw new TypeError('interrupted'); });
  await assert.rejects(transport(url, { method: 'POST', body }, { delivery: 'keyed' }), e => e.uncertain);
  assert.equal(calls, 1);
  assert.equal(await body.get('file').text(), 'sample');
});

test('ordinary validation and rate-limit responses keep their status', async t => {
  let calls = 0;
  mock(t, async () => Response.json({ code: 'General.Validation' }, { status: ++calls === 1 ? 400 : 429 }));
  await assert.rejects(transport(url, {}, { delivery: 'read' }), e => e.status === 400 && e.code === 'General.Validation');
  await assert.rejects(transport(url, {}, { delivery: 'read' }), e => e.status === 429);
  assert.equal(calls, 2);
});

test('only explicit no-content responses confirm an empty write result', async t => {
  let calls = 0;
  mock(t, async () => ++calls === 1 ? new Response(null, { status: 204 }) : new Response(''));
  const init = { method: 'PATCH' };
  assert.equal(await transport(url, init, { delivery: 'write' }), null);
  await assert.rejects(transport(url, init, { delivery: 'write' }),
    e => e instanceof ApiError && e.failure === 'response' && e.uncertain);
  assert.equal(calls, 2);
});

test('HTTP 200 with a failure envelope never acknowledges or replays a write', async t => {
  let calls = 0;
  mock(t, () => {
    calls++;
    return Response.json({ success: false, statusCode: 500, data: null });
  });
  await assert.rejects(transport(url, { method: 'POST' }, { delivery: 'write' }),
    e => e instanceof ApiError && e.failure === 'response' && e.uncertain);
  assert.equal(calls, 1);
});

test('proxy 499 retries reads only and reports uncertain writes without replay', async t => {
  let calls = 0;
  mock(t, () => ++calls === 2 ? ok() : new Response('', { status: 499 }));
  assert.deepEqual(await transport(url, {}, { delivery: 'read' }), { data: 1 });
  for (const delivery of ['write', 'keyed', 'auth', 'pulse']) {
    await assert.rejects(transport(url, { method: 'POST' }, { delivery }),
      e => e.status === 499 && e.uncertain === ['write', 'keyed'].includes(delivery));
  }
  assert.equal(calls, 6);
});

test('a delayed body cannot acknowledge a write after the network dropped', async t => {
  const events = new EventTarget();
  const previous = [globalThis.addEventListener, globalThis.removeEventListener];
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  t.after(() => {
    [globalThis.addEventListener, globalThis.removeEventListener] = previous;
  });
  const online = mock(t, async () => ({
    ok: true, status: 200, text: async () => {
      online(false);
      events.dispatchEvent(new Event('offline'));
      online(true);
      return '{"data":1}';
    },
  }));
  await assert.rejects(transport(url, { method: 'POST' }, { delivery: 'write' }),
    e => e.failure === 'offline' && e.uncertain);
});

test('module evaluation failures propagate and are never retried', async () => {
  const { loadPage } = await import('../src/api/pageLoad.ts');
  let calls = 0;
  await assert.rejects(loadPage(async () => {
    calls++;
    throw new TypeError('component initialization failed');
  }), /initialization failed/);
  assert.equal(calls, 1);
});

test('a failed page download is retried once and classified separately from application errors', async () => {
  const { loadPage, isModuleFetchFailure } = await import('../src/api/pageLoad.ts');
  const error = new TypeError('Failed to fetch dynamically imported module: /dummy.js');
  assert.equal(isModuleFetchFailure(error), true);
  assert.equal(isModuleFetchFailure(new TypeError('unexpected undefined')), false);
  assert.equal(isModuleFetchFailure(new SyntaxError('module script')), false);
  let calls = 0;
  const loaded = await loadPage(async () => {
    if (++calls === 1) throw error;
    return 'ok';
  });
  assert.equal(loaded, 'ok');
  assert.equal(calls, 2);
});
