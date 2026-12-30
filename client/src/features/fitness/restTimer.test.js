import test from 'node:test';
import assert from 'node:assert/strict';
import { getRestSecondsRemaining } from './restTimer.js';

test('rest timer uses the end timestamp rather than counting interval ticks', () => {
  assert.equal(getRestSecondsRemaining(10_000, 1_000), 9);
  assert.equal(getRestSecondsRemaining(10_000, 9_100), 1);
  assert.equal(getRestSecondsRemaining(10_000, 10_000), 0);
  assert.equal(getRestSecondsRemaining(10_000, 12_000), 0);
  assert.equal(getRestSecondsRemaining(null, 1_000), 0);
});
