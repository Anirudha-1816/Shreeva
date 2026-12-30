import { Meal, WaterLog } from '../models/meal.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { getZonedDayBoundary, startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';
import { UserSettings } from '../../settings/models/userSettings.model.js';
import { User } from '../../auth/models/user.model.js';
import { getUsdaFood, searchUsdaFoods } from './usdaFoodService.js';
import { scaleNutrients, summarizeMealNutrients } from './nutrition.js';

const macroValues = (nutrients) => ({
  calories: nutrients.calories ?? 0,
  protein: nutrients.protein ?? 0,
  carbs: nutrients.carbs ?? 0,
  fat: nutrients.fat ?? 0,
});

export const searchFoods = (query) => searchUsdaFoods(query);

export const getFoodDetails = (fdcId) => getUsdaFood(Number(fdcId));

export const logFood = async (userId, data) => {
  if (data.requestId) {
    const existing = await Meal.findOne({ userId, requestId: data.requestId });
    if (existing) return existing;
  }
  const food = await getUsdaFood(data.fdcId);
  const consumedNutrients = scaleNutrients(food.nutrientsPer100g, data.quantityGrams);
  const meal = {
    userId,
    name: food.name,
    mealType: data.mealType,
    loggedAt: data.loggedAt || new Date(),
    fdcId: food.fdcId,
    foodCategory: food.category,
    dataType: food.dataType,
    quantityGrams: data.quantityGrams,
    nutrientSnapshot: {
      source: 'USDA FoodData Central',
      fetchedAt: new Date(),
      nutrientsPer100g: food.nutrientsPer100g,
    },
    ...macroValues(consumedNutrients),
    requestId: data.requestId,
  };
  try {
    const result = await logMeal(userId, meal);
    return result.meal;
  } catch (error) {
    if (error?.code === 11000 && data.requestId) {
      const existing = await Meal.findOne({ userId, requestId: data.requestId });
      if (existing) return existing;
    }
    throw error;
  }
};

export const updateMeal = async (userId, mealId, data) => {
  const meal = await Meal.findOne({ userId, _id: mealId });
  if (!meal) throw new ApiError(404, 'Meal not found');
  if (data.quantityGrams !== undefined) {
    const per100g = meal.nutrientSnapshot?.nutrientsPer100g;
    if (!per100g) throw new ApiError(400, 'Only USDA foods have an editable serving quantity');
    const consumed = scaleNutrients(per100g, data.quantityGrams);
    meal.quantityGrams = data.quantityGrams;
    Object.assign(meal, macroValues(consumed));
  }
  for (const key of ['mealType', 'name', 'calories', 'protein', 'carbs', 'fat']) {
    if (data[key] !== undefined) meal[key] = data[key];
  }
  await meal.save();
  return meal;
};

export const deleteMeal = async (userId, mealId) => {
  const meal = await Meal.findOneAndDelete({ userId, _id: mealId });
  if (!meal) throw new ApiError(404, 'Meal not found');
  return { message: 'Meal deleted' };
};

export const getNutritionDay = async (userId, dateKey) => {
  const settings = await UserSettings.findOne({ userId }).select('timezone').lean();
  const user = settings?.timezone ? null : await User.findById(userId).select('timezone').lean();
  const timeZone = settings?.timezone || user?.timezone || 'UTC';
  const start = getZonedDayBoundary(dateKey, timeZone);
  const nextDate = new Date(`${dateKey}T00:00:00.000Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const end = getZonedDayBoundary(nextDate.toISOString().slice(0, 10), timeZone);
  const meals = await Meal.find({ userId, loggedAt: { $gte: start, $lt: end } })
    .sort({ loggedAt: 1 })
    .lean();
  const nutrition = summarizeMealNutrients(meals);
  return { date: dateKey, timeZone, meals, ...nutrition };
};

export const logMeal = async (userId, data) => {
  const meal = await Meal.create({ ...data, userId });

  // Check if all meals logged for today (breakfast, lunch, dinner)
  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const meals = await Meal.find({
    userId,
    loggedAt: { $gte: today, $lt: tomorrow },
    mealType: { $in: ['breakfast', 'lunch', 'dinner'] },
  });

  if (meals.length >= 3) {
    // Check if daily water goal met
    const todaysWater = await WaterLog.find({
      userId,
      loggedAt: { $gte: today, $lt: tomorrow },
    });
    const totalWater = todaysWater.reduce((sum, w) => sum + w.amount, 0);

    // Award meal XP (once per day)
    const mealXpAwarded = await recordXp(
      userId,
      'LOG_MEALS_DAILY',
      10,
      `meals-${today.toISOString()}-${userId}`
    );

    return { meal, xpResult: mealXpAwarded };
  }

  return { meal };
};

export const getMealsByDay = async (userId, date) => {
  const dayStart = startOfUtcDay(date);
  const dayEnd = startOfNextUtcDay(dayStart);

  const meals = await Meal.find({
    userId,
    loggedAt: { $gte: dayStart, $lt: dayEnd },
  });
  return meals;
};

export const logWater = async (userId, amount) => {
  if (amount <= 0) {
    throw new ApiError(400, 'Water amount must be positive');
  }

  const waterLog = await WaterLog.create({ userId, amount });

  // Check daily water goal and award XP
  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const todaysWater = await WaterLog.find({
    userId,
    loggedAt: { $gte: today, $lt: tomorrow },
  });
  const totalWater = todaysWater.reduce((sum, w) => sum + w.amount, 0);

  // Assuming default 2000ml goal, can be customized later
  const dailyGoal = 2000;
  if (totalWater >= dailyGoal && totalWater - amount < dailyGoal) {
    await recordXp(
      userId,
      'DAILY_WATER_GOAL',
      10,
      `water-${today.toISOString()}-${userId}`
    );
  }

  return { waterLog, totalWater };
};

export const getWaterSummary = async (userId) => {
  const today = startOfUtcDay();
  const tomorrow = startOfNextUtcDay(today);

  const todaysWater = await WaterLog.find({
    userId,
    loggedAt: { $gte: today, $lt: tomorrow },
  });
  const totalWater = todaysWater.reduce((sum, w) => sum + w.amount, 0);

  return {
    totalWater,
    count: todaysWater.length,
    entries: todaysWater,
  };
};

export const getFavoriteFoods = async (userId) => {
  const foods = await Meal.find({ userId, isFavorite: true });
  return foods;
};

export const toggleFavorite = async (userId, mealId) => {
  const meal = await Meal.findOne({ userId, _id: mealId });
  if (!meal) {
    throw new ApiError(404, 'Meal not found');
  }
  meal.isFavorite = !meal.isFavorite;
  await meal.save();
  return meal;
};