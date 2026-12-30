import { Router } from 'express';
import {
  logMeal,
  getMealsByDay,
  getFavoriteFoods,
  toggleFavorite,
  logWater,
  getWaterSummary,
  searchFoods,
  getFoodDetails,
  logFood,
  updateMeal,
  deleteMeal,
  getNutritionDay,
} from '../controllers/food.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  fdcIdSchema,
  foodSearchSchema,
  mealSchema,
  mealUpdateSchema,
  nutritionDayQuerySchema,
  usdaMealSchema,
  waterLogSchema,
} from '../validations/food.validator.js';
import { objectIdSchema } from '../../../utils/requestSchemas.js';
import { ApiError } from '../../../utils/ApiError.js';

const router = Router();
const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new ApiError(400, 'Validation failed', errors));
  }
  req.validatedQuery = result.data;
  return next();
};

router.use(auth);

// Meals
router.get('/foods/search', validateQuery(foodSearchSchema), searchFoods);
router.get('/foods/:fdcId', (req, res, next) => {
  if (!fdcIdSchema.safeParse(req.params.fdcId).success) return next(new ApiError(400, 'Invalid food ID'));
  return next();
}, getFoodDetails);
router.get('/nutrition/day', validateQuery(nutritionDayQuerySchema), getNutritionDay);
router.post('/meals', validate(mealSchema), logMeal);
router.post('/meals/from-food', validate(usdaMealSchema), logFood);
router.get('/meals', getMealsByDay);
router.get('/meals/favorites', getFavoriteFoods);
router.patch('/meals/:mealId', (req, res, next) => {
  if (!objectIdSchema.safeParse(req.params.mealId).success) return next(new ApiError(400, 'Invalid meal ID'));
  return next();
}, validate(mealUpdateSchema), updateMeal);
router.delete('/meals/:mealId', (req, res, next) => {
  if (!objectIdSchema.safeParse(req.params.mealId).success) return next(new ApiError(400, 'Invalid meal ID'));
  return next();
}, deleteMeal);
router.patch('/meals/:mealId/favorite', toggleFavorite);

// Water
router.post('/water', validate(waterLogSchema), logWater);
router.get('/water/summary', getWaterSummary);

export default router;