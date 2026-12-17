import { Meal, WaterLog } from '../models/meal.model.js';
import { recordXp } from '../../gamification/services/xpService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { startOfUtcDay, startOfNextUtcDay } from '../../../utils/date.js';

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