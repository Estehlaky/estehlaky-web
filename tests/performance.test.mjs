import test from 'node:test';
import assert from 'node:assert/strict';
import { latest, readingRequest, visibleReadings } from '../src/features/electricity/readingPage.ts';
import { QueryClient } from '@tanstack/react-query';

const first = { page: 1, pageSize: 20, from: undefined, to: undefined };
const data = { ...latest, items: Array.from({length: 30}, (_, i) => i), totalCount: 41, totalPages: 2 };

test('the chart and the first page share one fetch and retain separate pagination', async () => {
  const client = new QueryClient();
  let calls = 0;
  const load = params => client.fetchQuery({
    queryKey: ['electricity', 'meter', 'test', 'readings', readingRequest(params)],
    queryFn: async () => { calls++; return data; },
  });
  const [chart, table] = await Promise.all([load(latest), load(first)]);
  assert.equal(calls, 1);
  const display = visibleReadings(table, first);
  assert.equal(display.totalPages, 3);
  assert.equal(display.pageSize, 20);
  assert.deepEqual(display.items, chart.items.slice(0,20));
  assert.equal(chart.items.length, 30);
  assert.equal(chart.totalPages, 2);
  client.clear();
});

test('filtered and later pages use their own requests and never reuse chart rows', () => {
  for (const extra of [{from:'2026-01-01'}, {to:'2026-01-31'}, {page:2}, {pageSize:50}]) {
    const params = {...first, ...extra};
    assert.equal(readingRequest(params), params);
    assert.equal(visibleReadings(data, params), data);
  }
  assert.equal(visibleReadings({...data, items:[], totalCount:0}, first).totalPages, 1);
});
