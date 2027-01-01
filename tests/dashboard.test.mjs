import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balanceOf, missingBalance, trend } from '../src/features/dashboard/figures.ts';

test('no monetary reading is unknown, while a recorded zero is a valid balance', () => {
  const missing = { balance: null, sinceReading: 0 };
  assert.deepEqual(balanceOf([]), { total: null, count: 0, estimated: false });
  assert.deepEqual(balanceOf([missing]), { total: null, count: 0, estimated: false });
  assert.deepEqual(balanceOf([missing, { balance: 0, sinceReading: 0 }]), {
    total: 0,
    count: 1,
    estimated: false,
  });
});

test('balances include post-reading top-ups only once and keep integer piastres', () => {
  assert.deepEqual(
    balanceOf([
      { balance: 120.1, sinceReading: 20 },
      { balance: 0.2, sinceReading: 0 },
      { balance: null, sinceReading: 5 },
    ]),
    { total: 120.3, count: 2, estimated: true },
  );
  assert.equal(balanceOf([{ balance: null, sinceReading: 5 }]).estimated, false);
});

test('monthly chart aggregates exactly six buckets in chronological order', () => {
  assert.deepEqual(trend([]), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(
    trend([{ monthlyRecharges: [0.1, 5, 1, 0, 0, 4] }, { monthlyRecharges: [0.2, 2, 0, 0, 0, 16] }]),
    [0.3, 7, 1, 0, 0, 20],
  );
});

test('malformed dashboard snapshots are rejected before rendering or replacing good cached data', async () => {
  const { parseOverview } = await import('../src/features/dashboard/contract.ts');
  const empty = { asOf: new Date().toISOString(), properties: [], meters: [] };
  assert.deepEqual(parseOverview(empty), empty);
  for (const data of [null, {}, { ...empty, properties: [null] },
    { ...empty, meters: [{ utility: 'private-data', monthlyRecharges: [] }] }]) {
    assert.throws(() => parseOverview(data), e =>
      e.failure === 'response' && !e.message.includes('private-data'));
  }
});

test('utility cards explain unavailable EGP without treating gas volumes or payments as money', () => {
  const volume = { unit: 'CubicMeter', prepaid: true, balance: null, sinceReading: 0, lastRecharge: 200 };
  const invoice = { ...volume, prepaid: false };
  const dual = { ...volume, unit: 'CubicMeterAndEgp' };
  assert.equal(missingBalance([]), 'empty');
  assert.equal(missingBalance([invoice]), 'postpaid');
  assert.equal(missingBalance([volume]), 'units');
  assert.equal(missingBalance([volume, invoice]), 'mixed');
  assert.equal(missingBalance([volume, invoice, dual]), 'unread');
  assert.equal(missingBalance([{ ...dual, unit: 'Egp' }]), 'unread');
  assert.deepEqual(balanceOf([invoice, volume, { ...dual, balance: 33.75 }, { ...dual, unit: 'Egp', balance: 84 }]),
    { total: 117.75, count: 2, estimated: false });
});

test('two entries seconds apart in one minute keep their order through the local form', async () => {
  const { toLocalInput, fromLocalInput } = await import('../src/lib/dates.ts');
  const times = [12, 47].map(s => new Date(2026, 1, 6, 12, 23, s));
  const values = times.map(date => fromLocalInput(toLocalInput(date, true)));
  assert.deepEqual(values, times.map(date => date.toISOString()));
});

test('recorded property balance excludes post-reading credits and approximate equivalents', async () => {
  const { recordedBalance } = await import('../src/features/dashboard/figures.ts');
  const meters = [
    { balance: 125, sinceReading: 25 },
    { balance: null, sinceReading: 0, activity: { equivalentEgp: 35 } },
    { balance: 0, sinceReading: 0 },
  ];
  assert.deepEqual(recordedBalance(meters), { total: 100, count: 2, estimated: false });
  assert.equal(balanceOf(meters).total, 125);
});

test('opening reading accepts Arabic digits and zero, rejects missing or invalid values', async () => {
  const { parseOpening } = await import('../src/features/analytics/opening.ts');
  const input = { value: '٠', cash: '١٢٫٥٠', date: '' };
  assert.deepEqual(parseOpening(input, true), { value: 0, secondaryValue: 12.50, observedAt: undefined });
  assert.equal(parseOpening(input, false).secondaryValue, undefined);
  for (const value of ['', '-1', '1.002', '1000000001', 'NaN'])
    assert.equal(parseOpening({ ...input, value }, false), 'amount');
  assert.equal(parseOpening({ ...input, cash: '' }, true), 'amount');
  assert.equal(parseOpening({ ...input, date: '2999-01-01' }, true), 'date');
  assert.equal(parseOpening({ ...input, date: 'bad' }, false), 'date');
});

test('editing an amount preserves the original timestamp down to fractional seconds', async () => {
  const { toLocalInput, fromLocalInput } = await import('../src/lib/dates.ts');
  const original = '2026-12-01T16:25:00.8991223+02:00';
  const date = new Date(original);
  assert.equal(fromLocalInput(toLocalInput(date), original), original);
  assert.equal(fromLocalInput(toLocalInput(date, true), original), original);
  const later = new Date(date.getTime() + 2000);
  assert.equal(fromLocalInput(toLocalInput(later, true), original), '2026-12-01T14:25:02.000Z');
});
