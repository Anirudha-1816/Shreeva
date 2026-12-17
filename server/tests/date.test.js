import test from 'node:test';
import assert from 'node:assert/strict';
import { startOfNextUtcDay, startOfUtcDay, utcDateRange } from '../src/utils/date.js';

test('UTC day boundaries remain correct across local offset and DST transitions', () => {
  const day = startOfUtcDay(new Date('2024-03-10T23:30:00-07:00'));

  assert.equal(day.toISOString(), '2024-03-11T00:00:00.000Z');
  assert.equal(startOfNextUtcDay(day).toISOString(), '2024-03-12T00:00:00.000Z');
});

test('date-only end filters include the entire UTC calendar day', () => {
  assert.deepEqual(utcDateRange('2024-03-10', '2024-03-10'), {
    $gte: new Date('2024-03-10T00:00:00.000Z'),
    $lt: new Date('2024-03-11T00:00:00.000Z'),
  });
});

test('timestamp filters preserve exact instants', () => {
  assert.deepEqual(utcDateRange('2024-03-10T10:00:00.000Z', '2024-03-10T12:00:00.000Z'), {
    $gte: new Date('2024-03-10T10:00:00.000Z'),
    $lte: new Date('2024-03-10T12:00:00.000Z'),
  });
});

test('invalid date-only filters fail explicitly', () => {
  assert.throws(() => utcDateRange(undefined, '2025-02-30'), {
    statusCode: 400,
    message: 'Invalid date filter',
  });
});
