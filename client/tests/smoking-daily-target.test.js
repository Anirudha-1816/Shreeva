import test from 'node:test';
import assert from 'node:assert/strict';
import { getDailyTargetStatus } from '../src/features/smoking/dailyTargetStatus.js';

test('daily target is not reached while count is below target', () => {
  assert.deepEqual(getDailyTargetStatus(4, 5), { reached: false, exceeded: false });
});

test('daily target is reached exactly at a positive target', () => {
  assert.deepEqual(getDailyTargetStatus(5, 5), { reached: true, exceeded: false });
});

test('daily target is exceeded above target, including a zero target', () => {
  assert.deepEqual(getDailyTargetStatus(6, 5), { reached: false, exceeded: true });
  assert.deepEqual(getDailyTargetStatus(1, 0), { reached: false, exceeded: true });
});

test('zero cigarettes with a zero target does not show a target warning', () => {
  assert.deepEqual(getDailyTargetStatus(0, 0), { reached: false, exceeded: false });
});
