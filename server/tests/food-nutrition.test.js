import test from 'node:test';
import assert from 'node:assert/strict';
import { Meal } from '../src/modules/food/models/meal.model.js';
import { normalizeNutrients, normalizeFood, searchUsdaFoods, getUsdaFood, clearUsdaFoodCache } from '../src/modules/food/services/usdaFoodService.js';
import { scaleNutrients, sumMealNutrients, summarizeMealNutrients } from '../src/modules/food/services/nutrition.js';
import { deleteMeal, getNutritionDay, logFood, updateMeal } from '../src/modules/food/services/foodService.js';
import { foodSearchSchema, mealUpdateSchema, usdaMealSchema } from '../src/modules/food/validations/food.validator.js';
import { updateSettingsSchema } from '../src/modules/settings/validations/settings.validator.js';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import { User } from '../src/modules/auth/models/user.model.js';

test('USDA nutrient normalization converts units and leaves unavailable nutrients null', () => {
  const nutrients = normalizeNutrients([
    { nutrientId: 1008, unitName: 'KCAL', value: 120 },
    { nutrientId: 1003, unitName: 'g', value: 3.5 },
    { nutrientId: 1093, unitName: 'g', value: 0.4 },
    { nutrientId: 1162, unitName: 'mg', value: 10 },
  ]);
  assert.equal(nutrients.calories, 120);
  assert.equal(nutrients.protein, 3.5);
  assert.equal(nutrients.sodium, 400);
  assert.equal(nutrients.vitaminC, 10);
  assert.equal(nutrients.fiber, null);
});

test('USDA kilojoules convert to kilocalories and invalid amounts are ignored', () => {
  const nutrients = normalizeNutrients([
    { nutrientId: 1008, unitName: 'kJ', value: 418.4 },
    { nutrientId: 1003, unitName: 'g', value: -1 },
    { nutrientId: 1106, unitName: 'µg', value: 20 },
  ]);
  assert.ok(Math.abs(nutrients.calories - 100) < 1e-10);
  assert.equal(nutrients.protein, null);
  assert.equal(nutrients.vitaminA, 20);
});

test('food normalization accepts USDA detailed-food response shape and missing nutrients', () => {
  const food = normalizeFood({
    fdcId: 123,
    description: '  Cooked oats ',
    foodCategory: 'Cereal',
    dataType: 'Foundation',
    foodNutrients: [{ nutrient: { id: 1008, unitName: 'KCAL' }, amount: 71 }],
  });
  assert.equal(food.fdcId, 123);
  assert.equal(food.name, 'Cooked oats');
  assert.equal(food.category, 'Cereal');
  assert.equal(food.dataType, 'Foundation');
  assert.equal(food.nutrientsPer100g.calories, 71);
  assert.equal(food.nutrientsPer100g.protein, null);
});

test('USDA search is cached and requests stay server-side with the configured key', async () => {
  const previousKey = process.env.USDA_API_KEY;
  const previousFetch = globalThis.fetch;
  let fetchCount = 0;
  process.env.USDA_API_KEY = 'test-secret';
  clearUsdaFoodCache();
  globalThis.fetch = async (url, options) => {
    fetchCount += 1;
    assert.equal(new URL(url).searchParams.get('api_key'), 'test-secret');
    assert.equal(options.method, 'POST');
    return {
      ok: true,
      json: async () => ({
        foods: [{
          fdcId: 123,
          description: 'Oats',
          foodCategory: 'Cereal',
          dataType: 'Foundation',
          foodNutrients: [{ nutrientId: 1008, unitName: 'kcal', value: 71 }],
        }],
      }),
    };
  };
  try {
    const first = await searchUsdaFoods('  Oats  ');
    const second = await searchUsdaFoods('oats');
    assert.deepEqual(first, second);
    assert.equal(fetchCount, 1);
    assert.equal(first[0].nutrientsPer100g.calories, 71);
  } finally {
    clearUsdaFoodCache();
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.USDA_API_KEY;
    else process.env.USDA_API_KEY = previousKey;
  }
});

test('USDA detail results are cached and upstream rate limits become a helpful service error', async () => {
  const previousKey = process.env.USDA_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.USDA_API_KEY = 'test-secret';
  clearUsdaFoodCache();
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ fdcId: 321, description: 'Pear', foodNutrients: [] }),
  });
  try {
    assert.equal((await getUsdaFood(321)).name, 'Pear');
    assert.equal((await getUsdaFood(321)).name, 'Pear');
    globalThis.fetch = async () => ({ ok: false, status: 429 });
    await assert.rejects(() => searchUsdaFoods('rate limited'), {
      statusCode: 503,
      message: 'Food database is busy. Please try again shortly',
    });
  } finally {
    clearUsdaFoodCache();
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.USDA_API_KEY;
    else process.env.USDA_API_KEY = previousKey;
  }
});

test('USDA-backed meal creation stores server-fetched nutrient snapshots and scales macros', async () => {
  const previousKey = process.env.USDA_API_KEY;
  const previousFetch = globalThis.fetch;
  const originalFindOne = Meal.findOne;
  const originalFind = Meal.find;
  const originalCreate = Meal.create;
  let createdMeal;
  process.env.USDA_API_KEY = 'test-secret';
  clearUsdaFoodCache();
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      fdcId: 456,
      description: 'Pear',
      foodCategory: 'Fruit',
      dataType: 'Foundation',
      foodNutrients: [
        { nutrient: { id: 1008, unitName: 'kcal' }, amount: 57 },
        { nutrient: { id: 1003, unitName: 'g' }, amount: 0.36 },
      ],
    }),
  });
  Meal.findOne = async () => null;
  Meal.find = async () => [];
  Meal.create = async (data) => {
    createdMeal = data;
    return data;
  };
  try {
    const result = await logFood('owner-id', {
      fdcId: 456,
      quantityGrams: 200,
      mealType: 'snack',
      loggedAt: '2026-12-30T10:00:00.000Z',
    });
    assert.equal(result.fdcId, 456);
    assert.equal(result.name, 'Pear');
    assert.equal(result.quantityGrams, 200);
    assert.equal(result.calories, 114);
    assert.equal(result.protein, 0.72);
    assert.equal(createdMeal.nutrientSnapshot.source, 'USDA FoodData Central');
    assert.equal(createdMeal.nutrientSnapshot.nutrientsPer100g.calories, 57);
  } finally {
    clearUsdaFoodCache();
    globalThis.fetch = previousFetch;
    Meal.findOne = originalFindOne;
    Meal.find = originalFind;
    Meal.create = originalCreate;
    if (previousKey === undefined) delete process.env.USDA_API_KEY;
    else process.env.USDA_API_KEY = previousKey;
  }
});

test('missing USDA key returns a setup error without making an external request', async () => {
  const previousKey = process.env.USDA_API_KEY;
  const previousFetch = globalThis.fetch;
  delete process.env.USDA_API_KEY;
  globalThis.fetch = async () => { throw new Error('The fetch must not be called'); };
  try {
    await assert.rejects(() => searchUsdaFoods('pear'), {
      statusCode: 503,
      message: 'Food database is not configured on the server',
    });
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey !== undefined) process.env.USDA_API_KEY = previousKey;
  }
});

test('USDA meal and search validators bound input and reject invalid quantities', () => {
  assert.equal(foodSearchSchema.safeParse({ q: ' oats ' }).success, true);
  assert.equal(foodSearchSchema.safeParse({ q: 'x' }).success, false);
  assert.equal(usdaMealSchema.safeParse({
    fdcId: 123,
    quantityGrams: 150,
    mealType: 'lunch',
    requestId: '4c7d68c1-3cbf-4f69-9f8c-f5c59892e1d5',
  }).success, true);
  assert.equal(usdaMealSchema.safeParse({ fdcId: 123, quantityGrams: 0, mealType: 'lunch' }).success, false);
  assert.equal(mealUpdateSchema.safeParse({ quantityGrams: 5001 }).success, false);
});

test('nutrition targets are optional user-entered settings with non-negative bounded values', () => {
  assert.equal(updateSettingsSchema.safeParse({ nutritionTargets: { calories: 1800, vitaminC: 75 } }).success, true);
  assert.equal(updateSettingsSchema.safeParse({ nutritionTargets: { protein: -1 } }).success, false);
  assert.equal(updateSettingsSchema.safeParse({ nutritionTargets: { unknownNutrient: 100 } }).success, true);
});

test('USDA portion calculations and day totals preserve missing nutrient values', () => {
  assert.deepEqual(scaleNutrients({ calories: 90, iron: null }, 200), { calories: 180, iron: null });
  assert.deepEqual(sumMealNutrients([{
    quantityGrams: 200,
    nutrientSnapshot: { nutrientsPer100g: { calories: 90, iron: null } },
  }]).calories, 180);
  assert.equal(sumMealNutrients([{
    quantityGrams: 200,
    nutrientSnapshot: { nutrientsPer100g: { calories: 90, iron: null } },
  }]).iron, null);
  const summary = summarizeMealNutrients([
    { quantityGrams: 100, nutrientSnapshot: { nutrientsPer100g: { calories: 90, iron: null } } },
    { calories: 50, protein: 1, carbs: 2, fat: 3 },
  ]);
  assert.equal(summary.totals.calories, 140);
  assert.equal(summary.coverage.calories, 2);
  assert.equal(summary.coverage.iron, 0);
});

test('meal update and delete queries are scoped to the authenticated owner', async () => {
  const originalFindOne = Meal.findOne;
  const originalDelete = Meal.findOneAndDelete;
  const userId = 'owner-id';
  const meal = {
    nutrientSnapshot: { nutrientsPer100g: { calories: 100, protein: 10 } },
    quantityGrams: 100,
    save: async () => {},
  };
  let updateFilter;
  let deleteFilter;
  Meal.findOne = async (filter) => {
    updateFilter = filter;
    return meal;
  };
  Meal.findOneAndDelete = async (filter) => {
    deleteFilter = filter;
    return null;
  };
  try {
    await updateMeal(userId, 'meal-id', { quantityGrams: 150 });
    assert.equal(updateFilter.userId, userId);
    assert.equal(meal.calories, 150);
    assert.equal(meal.protein, 15);
    await assert.rejects(() => deleteMeal(userId, 'meal-id'), { statusCode: 404 });
    assert.equal(deleteFilter.userId, userId);
    assert.equal(deleteFilter._id, 'meal-id');
  } finally {
    Meal.findOne = originalFindOne;
    Meal.findOneAndDelete = originalDelete;
  }
});

test('daily nutrition reads one owner-scoped local-day range and aggregates its saved snapshots', async () => {
  const originalSettingsFind = UserSettings.findOne;
  const originalUserFind = User.findById;
  const originalMealFind = Meal.find;
  const userId = 'owner-id';
  let mealFilter;
  UserSettings.findOne = () => ({ select: () => ({ lean: async () => ({ timezone: 'Asia/Kolkata' }) }) });
  User.findById = () => { throw new Error('Saved timezone settings should be used'); };
  Meal.find = (filter) => {
    mealFilter = filter;
    return {
      sort() { return this; },
      lean: async () => [{
        quantityGrams: 150,
        nutrientSnapshot: { nutrientsPer100g: { calories: 100 } },
      }],
    };
  };
  try {
    const result = await getNutritionDay(userId, '2026-12-30');
    assert.equal(mealFilter.userId, userId);
    assert.equal(mealFilter.loggedAt.$gte.toISOString(), '2026-12-29T18:30:00.000Z');
    assert.equal(mealFilter.loggedAt.$lt.toISOString(), '2026-12-30T18:30:00.000Z');
    assert.equal(result.totals.calories, 150);
    assert.equal(result.timeZone, 'Asia/Kolkata');
  } finally {
    UserSettings.findOne = originalSettingsFind;
    User.findById = originalUserFind;
    Meal.find = originalMealFind;
  }
});

test('retrying a food log with the same request ID returns the owner-scoped existing meal', async () => {
  const originalFindOne = Meal.findOne;
  const userId = 'owner-id';
  const existing = { _id: 'existing-meal' };
  let captured;
  Meal.findOne = async (filter) => {
    captured = filter;
    return existing;
  };
  try {
    assert.equal(await logFood(userId, { requestId: 'request-id', fdcId: 123 }), existing);
    assert.deepEqual(captured, { userId, requestId: 'request-id' });
  } finally {
    Meal.findOne = originalFindOne;
  }
});
