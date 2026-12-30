import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleNutrients, sumMealNutrients } from './nutrition.js';

test('food quantity scales each known nutrient and keeps unavailable nutrients missing', () => {
  assert.deepEqual(scaleNutrients({ calories: 100, protein: 4, iron: null }, 150), {
    calories: 150,
    protein: 6,
    iron: null,
  });
});

test('daily totals combine USDA snapshots and legacy macro-only meal records', () => {
  const totals = sumMealNutrients([
    {
      quantityGrams: 150,
      nutrientSnapshot: {
        nutrientsPer100g: { calories: 200, protein: 10, fiber: null },
      },
    },
    { calories: 50, protein: 2, carbs: 10, fat: 1 },
  ]);
  assert.equal(totals.calories, 350);
  assert.equal(totals.protein, 17);
  assert.equal(totals.carbs, 10);
  assert.equal(totals.fat, 1);
  assert.equal(totals.fiber, null);
});
