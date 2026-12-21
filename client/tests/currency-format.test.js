import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCurrency } from '../src/utils/formatCurrency.js';

test('formats amounts with Indian rupees and Indian digit grouping', () => {
  assert.equal(formatCurrency(123456.78), '₹1,23,456.78');
});

test('formats zero as Indian rupees', () => {
  assert.equal(formatCurrency(0), '₹0.00');
});
