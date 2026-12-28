import test from 'node:test';
import assert from 'node:assert/strict';
import {
  displayBodyMeasurement,
  displayBodyWeight,
  getPlausibleBodyWeightRows,
  formatPeriodLabel,
  getDominantLabel,
  getHabitHeatmapCells,
  hasPositiveValue,
  sumValues,
} from '../src/features/dashboard/dashboardAnalytics.js';

test('series summaries tolerate empty and zero-only data', () => {
  assert.equal(sumValues([]), 0);
  assert.equal(sumValues([{ value: 3 }, { value: '2' }]), 5);
  assert.equal(hasPositiveValue([{ value: 0 }, { value: null }]), false);
  assert.equal(hasPositiveValue([{ value: 0 }, { value: 1 }]), true);
});

test('body metrics display in the saved measurement system', () => {
  assert.equal(displayBodyWeight(72, 'metric'), 72);
  assert.equal(displayBodyWeight(72, 'imperial'), 158.7);
  assert.equal(displayBodyMeasurement(80, 'imperial'), 31.5);
  assert.equal(displayBodyMeasurement(null, 'metric'), null);
});

test('body weight trends retain valid entries and separate implausible values', () => {
  const result = getPlausibleBodyWeightRows([
    { key: '2026-12-23', weight: 72 },
    { key: '2026-12-24', weight: 465 },
  ]);
  assert.equal(result.valid.length, 1);
  assert.equal(result.outliers[0].weight, 465);
});

test('period labels support day and month buckets', () => {
  assert.match(formatPeriodLabel('2026-12-24', 'day'), /24/);
  assert.match(formatPeriodLabel('2026-12', 'month'), /Dec/);
});

test('habit heatmap aligns first day and dominant labels use actual values', () => {
  const cells = getHabitHeatmapCells([{ key: '2026-12-21', count: 1 }]);
  assert.equal(cells.filter((cell) => cell.isPadding).length, 1);
  assert.equal(getDominantLabel([{ name: 'Food', amount: 4 }, { name: 'Travel', amount: 9 }], 'name', 'amount'), 'Travel');
  assert.equal(getDominantLabel([]), null);
});
