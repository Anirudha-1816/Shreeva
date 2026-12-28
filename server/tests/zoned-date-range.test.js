import test from 'node:test';
import assert from 'node:assert/strict';
import { getZonedDayBoundary, getZonedDateRange } from '../src/utils/date.js';

test('date ranges use the saved timezone calendar day, including India midnight', () => {
  const range = getZonedDateRange('7d', 'Asia/Kolkata', new Date('2026-12-24T13:38:00.000Z'));

  assert.equal(range.startDate.toISOString(), '2026-12-17T18:30:00.000Z');
  assert.equal(range.endDate.toISOString(), '2026-12-24T13:38:00.000Z');
  assert.equal(range.todayKey, '2026-12-24');
});

test('zoned day boundaries account for daylight-saving changes', () => {
  const springStart = getZonedDayBoundary('2026-03-08', 'America/New_York');
  const springEnd = getZonedDayBoundary('2026-03-09', 'America/New_York');
  const autumnStart = getZonedDayBoundary('2026-11-01', 'America/New_York');
  const autumnEnd = getZonedDayBoundary('2026-11-02', 'America/New_York');

  assert.equal((springEnd - springStart) / 3_600_000, 23);
  assert.equal((autumnEnd - autumnStart) / 3_600_000, 25);
});

test('invalid range and timezone are rejected explicitly', () => {
  assert.throws(() => getZonedDateRange('forever', 'UTC'), /Invalid date range/);
  assert.throws(() => getZonedDateRange('7d', 'Invalid/Timezone'), /Invalid timezone/);
});
