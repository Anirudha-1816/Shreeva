import { NUTRIENTS } from './usdaFoodService.js';

export const scaleNutrients = (nutrients, quantityGrams) => Object.fromEntries(
  Object.entries(nutrients).map(([key, value]) => [
    key,
    Number.isFinite(value) ? (value * quantityGrams) / 100 : null,
  ])
);

export const summarizeMealNutrients = (meals) => {
  const totals = Object.fromEntries(Object.keys(NUTRIENTS).map((key) => [key, { amount: 0, count: 0 }]));
  for (const meal of meals) {
    const snapshot = meal.nutrientSnapshot?.nutrientsPer100g;
    const consumed = snapshot
      ? scaleNutrients(snapshot, meal.quantityGrams)
      : {
        calories: meal.calories,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
      };
    for (const [key, value] of Object.entries(consumed)) {
      if (!totals[key] || !Number.isFinite(value)) continue;
      totals[key].amount += value;
      totals[key].count += 1;
    }
  }
  return {
    totals: Object.fromEntries(Object.entries(totals).map(([key, total]) => [
      key,
      total.count ? total.amount : null,
    ])),
    coverage: Object.fromEntries(Object.entries(totals).map(([key, total]) => [key, total.count])),
  };
};

export const sumMealNutrients = (meals) => summarizeMealNutrients(meals).totals;
