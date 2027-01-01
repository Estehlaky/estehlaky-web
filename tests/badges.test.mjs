import assert from 'node:assert/strict';
import test from 'node:test';
import { startBadges, badgeDelay, isBadges } from '../src/features/updates/badges.ts';

test('badge intervals and retry ceilings', () => {
  assert.equal(badgeDelay(true, 0), 300_000);
  assert.equal(badgeDelay(false, 0), 30_000);
  assert.deepEqual([1, 2, 3, 4, 5, 100].map(n => badgeDelay(true, n)), [30, 60, 120, 240, 300, 300].map(x => x * 1000));
  assert.equal(isBadges({ count: 0, waiting: 101 }), true);
  for (const value of [null, {}, { count: -1, waiting: 1 }, { count: '0', waiting: 1 }, { count: 0, waiting: 0.1 }])
    assert.equal(isBadges(value), false);
});

test('single-tab fallback pauses, recovers and ignores superseded requests', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const win = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const nav = { onLine: true };
  for (const [name, value] of Object.entries({ window: win, document: doc, navigator: nav, BroadcastChannel: undefined })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name]);
  }
  let calls = 0;
  const snapshots = [];
  let fail = false;
  let held;
  let defer = false;
  const worker = startBadges('a', () => true, async signal => {
    calls++;
    if (fail) throw new Error('temporary');
    if (defer) return new Promise(done => { held = { done, signal }; });
    return { count: calls, waiting: 1 };
  }, value => snapshots.push(value.count), 'retry');
  async function tick(ms) {
    t.mock.timers.tick(ms);
    await new Promise(done => setImmediate(done));
  }
  await tick(0);
  worker.connection(true);
  await tick(299999);
  assert.equal(calls, 1);
  await tick(1);
  assert.equal(calls, 2);
  worker.connection(false);
  await tick(30000);
  assert.equal(calls, 3);
  worker.connection(true, true);
  worker.change();
  await tick(160);
  assert.equal(calls, 4);
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  await tick(600000);
  assert.equal(calls, 4);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  defer = true;
  await tick(0);
  nav.onLine = false;
  win.dispatchEvent(new Event('offline'));
  assert.equal(held.signal.aborted, true);
  held.done({ count: 999, waiting: 1 });
  await tick(600000);
  assert.equal(calls, 5);
  defer = false;
  nav.onLine = true;
  win.dispatchEvent(new Event('online'));
  await tick(0);
  assert.deepEqual(snapshots, [1,2,3,4,6]);
  fail = true;
  worker.change();
  await tick(160);
  await tick(30000);
  worker.change();
  await tick(59999);
  assert.equal(calls, 8);
  fail = false;
  await tick(1);
  assert.equal(calls, 9);
  worker.close();
  await tick(600000);
  assert.equal(calls, 9);
});

test('separate accounts use distinct channels and blocked Web Locks fall back to a local read', async t => {
  const channels = new Map();
  class Channel {
    constructor(key) {
      channels.set(key, this);
    }
    postMessage(value) { this.last = value; }
    close() { this.closed = true; }
  }
  const nav = { onLine: true, get locks() { throw new DOMException('Denied', 'SecurityError'); } };
  const win = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const workers = [];
  t.after(() => workers.forEach(worker => worker.close()));
  for (const [name, value] of Object.entries({ window: win, document: doc, navigator: nav, BroadcastChannel: Channel })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name]);
  }
  const values = await Promise.all(['a', 'b'].map((account, i) =>
    new Promise(done => workers.push(startBadges(account, () => true,
      async () => ({ count: i, waiting: 0, private: 'ignored' }), done, 'retry')))));
  assert.equal(channels.size, 2);
  assert.deepEqual(values, [{ count: 0, waiting: 0 }, { count: 1, waiting: 0 }]);
  assert.deepEqual([...channels.values()].map(c => c.last), values);
});
