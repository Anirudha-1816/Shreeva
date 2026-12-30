export const nutrientGroups = [
  {
    id: 'macros',
    title: 'Macronutrients',
    keys: ['calories', 'protein', 'carbs', 'fat', 'fiber'],
  },
  {
    id: 'vitamins',
    title: 'Vitamins',
    keys: ['vitaminA', 'vitaminC', 'vitaminD', 'vitaminE', 'vitaminK', 'vitaminB1', 'vitaminB2', 'vitaminB3', 'vitaminB6', 'vitaminB12', 'folate'],
  },
  {
    id: 'minerals',
    title: 'Minerals',
    keys: ['sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'zinc', 'phosphorus'],
  },
  {
    id: 'other',
    title: 'Other nutrients',
    keys: ['sugar', 'saturatedFat', 'cholesterol'],
  },
];

export const nutrientDefinitions = {
  calories: { label: 'Calories', unit: 'kcal' },
  protein: { label: 'Protein', unit: 'g' },
  carbs: { label: 'Carbohydrates', unit: 'g' },
  fat: { label: 'Total fat', unit: 'g' },
  fiber: { label: 'Dietary fibre', unit: 'g' },
  sugar: { label: 'Total sugars', unit: 'g' },
  saturatedFat: { label: 'Saturated fat', unit: 'g' },
  cholesterol: { label: 'Cholesterol', unit: 'mg' },
  sodium: { label: 'Sodium', unit: 'mg' },
  potassium: { label: 'Potassium', unit: 'mg' },
  calcium: { label: 'Calcium', unit: 'mg' },
  iron: { label: 'Iron', unit: 'mg' },
  magnesium: { label: 'Magnesium', unit: 'mg' },
  zinc: { label: 'Zinc', unit: 'mg' },
  phosphorus: { label: 'Phosphorus', unit: 'mg' },
  vitaminA: { label: 'Vitamin A', unit: 'µg RAE' },
  vitaminC: { label: 'Vitamin C', unit: 'mg' },
  vitaminD: { label: 'Vitamin D', unit: 'µg' },
  vitaminE: { label: 'Vitamin E', unit: 'mg' },
  vitaminK: { label: 'Vitamin K', unit: 'µg' },
  vitaminB1: { label: 'Vitamin B1 (thiamin)', unit: 'mg' },
  vitaminB2: { label: 'Vitamin B2 (riboflavin)', unit: 'mg' },
  vitaminB3: { label: 'Vitamin B3 (niacin)', unit: 'mg' },
  vitaminB6: { label: 'Vitamin B6', unit: 'mg' },
  vitaminB12: { label: 'Vitamin B12', unit: 'µg' },
  folate: { label: 'Folate', unit: 'µg' },
};

export const scaleNutrients = (nutrients, grams) => Object.fromEntries(
  Object.entries(nutrients || {}).map(([key, value]) => [
    key,
    Number.isFinite(value) ? (value * grams) / 100 : null,
  ])
);

export const sumMealNutrients = (meals = []) => {
  const totals = Object.fromEntries(Object.keys(nutrientDefinitions).map((key) => [key, { amount: 0, count: 0 }]));
  for (const meal of meals) {
    const per100g = meal.nutrientSnapshot?.nutrientsPer100g;
    const consumed = per100g
      ? scaleNutrients(per100g, meal.quantityGrams)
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
  return Object.fromEntries(Object.entries(totals).map(([key, total]) => [
    key,
    total.count ? total.amount : null,
  ]));
};

export const formatNutrient = (value) => (
  Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)
    : '—'
);
