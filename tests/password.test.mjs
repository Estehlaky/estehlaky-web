import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasPasswordClasses } from '../src/lib/password.ts';

test('New passwords require all four Identity character classes', () => {
  assert.equal(hasPasswordClasses('Example!42'), true);
  for (const value of ['example!42', 'EXAMPLE!42', 'Example!!!', 'Example123', 'مثالExample!']) {
    assert.equal(hasPasswordClasses(value), false);
  }
});
