import { ApiError } from '../../../utils/ApiError.js';

const USDA_BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const SEARCH_CACHE_TTL = 5 * 60 * 1000;
const FOOD_CACHE_TTL = 30 * 60 * 1000;
const CACHE_LIMIT = 200;
const cache = new Map();

export const NUTRIENTS = {
  calories: { label: 'Calories', unit: 'kcal', ids: [1008, 1062, 2047, 2048] },
  protein: { label: 'Protein', unit: 'g', ids: [1003] },
  carbs: { label: 'Carbohydrates', unit: 'g', ids: [1005] },
  fat: { label: 'Total fat', unit: 'g', ids: [1004] },
  fiber: { label: 'Dietary fibre', unit: 'g', ids: [1079] },
  sugar: { label: 'Total sugars', unit: 'g', ids: [2000, 1063] },
  saturatedFat: { label: 'Saturated fat', unit: 'g', ids: [1258] },
  cholesterol: { label: 'Cholesterol', unit: 'mg', ids: [1253] },
  sodium: { label: 'Sodium', unit: 'mg', ids: [1093] },
  potassium: { label: 'Potassium', unit: 'mg', ids: [1092] },
  calcium: { label: 'Calcium', unit: 'mg', ids: [1087] },
  iron: { label: 'Iron', unit: 'mg', ids: [1089] },
  magnesium: { label: 'Magnesium', unit: 'mg', ids: [1090] },
  zinc: { label: 'Zinc', unit: 'mg', ids: [1095] },
  phosphorus: { label: 'Phosphorus', unit: 'mg', ids: [1091] },
  vitaminA: { label: 'Vitamin A', unit: 'µg RAE', standardUnit: 'µg', ids: [1106] },
  vitaminC: { label: 'Vitamin C', unit: 'mg', ids: [1162] },
  vitaminD: { label: 'Vitamin D', unit: 'µg', ids: [1114] },
  vitaminE: { label: 'Vitamin E', unit: 'mg', ids: [1109] },
  vitaminK: { label: 'Vitamin K', unit: 'µg', ids: [1185] },
  vitaminB1: { label: 'Vitamin B1 (thiamin)', unit: 'mg', ids: [1165] },
  vitaminB2: { label: 'Vitamin B2 (riboflavin)', unit: 'mg', ids: [1166] },
  vitaminB3: { label: 'Vitamin B3 (niacin)', unit: 'mg', ids: [1167] },
  vitaminB6: { label: 'Vitamin B6', unit: 'mg', ids: [1175] },
  vitaminB12: { label: 'Vitamin B12', unit: 'µg', ids: [1178] },
  folate: { label: 'Folate', unit: 'µg', ids: [1177] },
};

const nutrientKeysById = new Map(
  Object.entries(NUTRIENTS).flatMap(([key, nutrient]) => nutrient.ids.map((id) => [id, key]))
);

const normalizedUnit = (unit) => String(unit || '')
  .toLowerCase()
  .replace(/[μµ]/g, 'u')
  .replace('mcg', 'ug')
  .replace(/\s/g, '');

const amountInStandardUnit = (amount, sourceUnit, standardUnit) => {
  if (!Number.isFinite(amount)) return null;
  const source = normalizedUnit(sourceUnit);
  const target = normalizedUnit(standardUnit);
  if (!source || source === target || (source === 'kcal' && target === 'kcal')) return amount;
  if (source === 'kj' && target === 'kcal') return amount / 4.184;
  if (source === 'mg' && target === 'g') return amount / 1000;
  if (source === 'g' && target === 'mg') return amount * 1000;
  if ((source === 'mg' && target === 'ug') || (source === 'mcg' && target === 'ug')) return amount * 1000;
  if ((source === 'ug' && target === 'mg') || (source === 'mcg' && target === 'mg')) return amount / 1000;
  return null;
};

export const normalizeNutrients = (foodNutrients = []) => {
  const nutrients = Object.fromEntries(Object.keys(NUTRIENTS).map((key) => [key, null]));
  const found = new Set();
  for (const entry of foodNutrients) {
    const nutrient = entry.nutrient || entry;
    const key = nutrientKeysById.get(Number(nutrient.id ?? nutrient.nutrientId));
    if (!key || found.has(key)) continue;
    const amount = Number(entry.amount ?? entry.value);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const value = amountInStandardUnit(
      amount,
      nutrient.unitName,
      NUTRIENTS[key].standardUnit || NUTRIENTS[key].unit
    );
    if (value === null || !Number.isFinite(value)) continue;
    nutrients[key] = value;
    found.add(key);
  }
  return nutrients;
};

export const normalizeFood = (food) => ({
  fdcId: Number(food.fdcId),
  name: String(food.description || food.lowercaseDescription || '').trim(),
  category: String(food.foodCategory || food.brandedFoodCategory || '').trim(),
  dataType: String(food.dataType || '').trim(),
  nutrientsPer100g: normalizeNutrients(food.foodNutrients),
});

const readCache = (key) => {
  const item = cache.get(key);
  if (!item) return null;
  if (item.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, item);
  return item.value;
};

const writeCache = (key, value, ttl) => {
  cache.delete(key);
  cache.set(key, { value, expiresAt: Date.now() + ttl });
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
};

const requestUsda = async (path, { method = 'GET', body } = {}) => {
  const apiKey = process.env.USDA_API_KEY;
  if (!apiKey) throw new ApiError(503, 'Food database is not configured on the server');

  const url = new URL(`${USDA_BASE_URL}/${path}`);
  url.searchParams.set('api_key', apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 404) throw new ApiError(404, 'Food not found in USDA FoodData Central');
      if (response.status === 429) throw new ApiError(503, 'Food database is busy. Please try again shortly');
      throw new ApiError(503, 'Food database is temporarily unavailable');
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'AbortError') throw new ApiError(504, 'Food database request timed out. Please try again');
    throw new ApiError(503, 'Could not reach the food database');
  } finally {
    clearTimeout(timeout);
  }
};

export const searchUsdaFoods = async (query, pageSize = 20) => {
  const normalizedQuery = query.trim().replace(/\s+/g, ' ').toLowerCase();
  const cacheKey = `search:${normalizedQuery}:${pageSize}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const result = await requestUsda('foods/search', {
    method: 'POST',
    body: { query: normalizedQuery, pageSize, pageNumber: 1 },
  });
  const foods = (Array.isArray(result.foods) ? result.foods : [])
    .filter((food) => Number.isInteger(Number(food.fdcId)) && food.description)
    .map((food) => ({
      fdcId: Number(food.fdcId),
      name: String(food.description).trim(),
      category: String(food.foodCategory || food.brandedFoodCategory || '').trim(),
      dataType: String(food.dataType || '').trim(),
      nutrientsPer100g: normalizeNutrients(food.foodNutrients),
    }));
  writeCache(cacheKey, foods, SEARCH_CACHE_TTL);
  return foods;
};

export const getUsdaFood = async (fdcId) => {
  const cacheKey = `food:${fdcId}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const food = await requestUsda(`food/${fdcId}`);
  const normalized = normalizeFood(food);
  if (!normalized.fdcId || !normalized.name) throw new ApiError(502, 'Food database returned invalid food details');
  writeCache(cacheKey, normalized, FOOD_CACHE_TTL);
  return normalized;
};

export const clearUsdaFoodCache = () => cache.clear();
