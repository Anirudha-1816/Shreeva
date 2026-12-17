import { Router } from 'express';
import {
  logMeal,
  getMealsByDay,
  getFavoriteFoods,
  toggleFavorite,
  logWater,
  getWaterSummary,
} from '../controllers/food.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { mealSchema, waterLogSchema } from '../validations/food.validator.js';

const router = Router();

router.use(auth);

// Meals
router.post('/meals', validate(mealSchema), logMeal);
router.get('/meals', getMealsByDay);
router.get('/meals/favorites', getFavoriteFoods);
router.patch('/meals/:mealId/favorite', toggleFavorite);

// Water
router.post('/water', validate(waterLogSchema), logWater);
router.get('/water/summary', getWaterSummary);

export default router;