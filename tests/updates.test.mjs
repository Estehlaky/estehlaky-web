import { test } from 'node:test';
import assert from 'node:assert/strict';
import { internalLink, monthLimit, withinLimit, validDays, validQuiet } from '../src/features/updates/helpers.ts';
import { roleNameProblem } from '../src/lib/roleName.ts';

test('Only local app links can be followed from notifications', () => {
  for (const path of [
    '//example.org',
    'https://example.org',
    '/\\example.org',
    '/api/v1/me',
    '/planning/../api',
    'javascript:alert(1)',
    '/properties/%2F%2Fevil',
  ])
    assert.equal(internalLink(path), null);
  assert.equal(internalLink('/properties/123/members'), '/properties/123/members');
  const id = 'cea669d9-41a1-4f83-9135-098e1c3eb5eb';
  assert.equal(internalLink('/notifications.html#planning-' + id), '/planning?resource=' + id);
  assert.equal(internalLink('/notifications.html'), '/notifications');
});
test('Budget dates and allocations use calendar months and piastres', () => {
  assert.equal(monthLimit('2028-02'), '2029-02');
  assert.ok(withinLimit(0.3, [0.1, 0.2, null]));
  assert.ok(!withinLimit(100, [20, 80, 0.01]));
});
test('Low balance thresholds can inherit but cannot be inverted', () => {
  assert.ok(validDays(null, null));
  assert.ok(validDays(3, 1));
  for (const bounds of [
    [3, 3],
    [1, 2],
    [3, null],
    [null, 1],
    [91, 3],
    [5, 0],
  ])
    assert.ok(!validDays(...bounds));
});
test('Quiet hours allow overnight windows, midnight and disabled values', () => {
  for (const hours of [
    [null, null],
    [0, 6],
    [23, 0],
    [22, 7],
  ])
    assert.ok(validQuiet(...hours));
  for (const hours of [
    [1, 1],
    [0, null],
    [24, 1],
    [5, 6.5],
  ])
    assert.ok(!validQuiet(...hours));
});
test('The delegated sender role is reserved regardless of casing', () => {
  assert.equal(roleNameProblem(' NotificationSender '), 'reserved');
  assert.equal(roleNameProblem('notificationsender'), 'reserved');
  assert.equal(roleNameProblem('OtherTeam'), null);
});
