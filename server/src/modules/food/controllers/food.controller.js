import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as foodService from '../services/foodService.js';

export const logMeal = asyncHandler(async (req, res) => {
  const result = await foodService.logMeal(req.user._id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const searchFoods = asyncHandler(async (req, res) => {
  const foods = await foodService.searchFoods(req.validatedQuery.q);
  res.json({ success: true, data: foods });
});

export const getFoodDetails = asyncHandler(async (req, res) => {
  const food = await foodService.getFoodDetails(req.params.fdcId);
  res.json({ success: true, data: food });
});

export const logFood = asyncHandler(async (req, res) => {
  const meal = await foodService.logFood(req.user._id, req.body);
  res.status(201).json({ success: true, data: meal });
});

export const updateMeal = asyncHandler(async (req, res) => {
  const meal = await foodService.updateMeal(req.user._id, req.params.mealId, req.body);
  res.json({ success: true, data: meal });
});

export const deleteMeal = asyncHandler(async (req, res) => {
  const result = await foodService.deleteMeal(req.user._id, req.params.mealId);
  res.json({ success: true, data: result });
});

export const getNutritionDay = asyncHandler(async (req, res) => {
  const data = await foodService.getNutritionDay(req.user._id, req.validatedQuery.date);
  res.json({ success: true, data });
});

export const getMealsByDay = asyncHandler(async (req, res) => {
  const { date } = req.query;
  const meals = await foodService.getMealsByDay(req.user._id, date ? new Date(date) : new Date());
  res.json({ success: true, data: meals });
});

export const getFavoriteFoods = asyncHandler(async (req, res) => {
  const foods = await foodService.getFavoriteFoods(req.user._id);
  res.json({ success: true, data: foods });
});

export const toggleFavorite = asyncHandler(async (req, res) => {
  const { mealId } = req.params;
  const meal = await foodService.toggleFavorite(req.user._id, mealId);
  res.json({ success: true, data: meal });
});

export const logWater = asyncHandler(async (req, res) => {
  const { amount } = req.body;
  const result = await foodService.logWater(req.user._id, amount);
  res.status(201).json({ success: true, data: result });
});

export const getWaterSummary = asyncHandler(async (req, res) => {
  const summary = await foodService.getWaterSummary(req.user._id);
  res.json({ success: true, data: summary });
});