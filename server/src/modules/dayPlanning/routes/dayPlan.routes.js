import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { objectIdSchema } from '../../../utils/requestSchemas.js';
import { ApiError } from '../../../utils/ApiError.js';
import {
  assignDayPlanTaskSchema,
  createDayPlanSchema,
  createDayPlanTemplateSchema,
  dateKeySchema,
  updateDayPlanTemplateSchema,
  updateBlockDescriptionSchema,
} from '../validations/dayPlan.validator.js';
import {
  assignTaskToBlock,
  createDayPlan,
  createTemplate,
  deleteTemplate,
  getDayPlan,
  getTemplates,
  updateTemplate,
  updateTemplateBlockDescription,
  updateDayPlanBlockDescription,
} from '../controllers/dayPlan.controller.js';

const router = Router();

const validateObjectIdParam = (key) => (req, res, next) => {
  if (!objectIdSchema.safeParse(req.params[key]).success) {
    return next(new ApiError(400, `Invalid ${key}`));
  }
  return next();
};

const validateDateKeyParam = (req, res, next) => {
  if (!dateKeySchema.safeParse(req.params.dateKey).success) {
    return next(new ApiError(400, 'Invalid plan date'));
  }
  return next();
};

router.use(auth);
router.get('/templates', getTemplates);
router.post('/templates', validate(createDayPlanTemplateSchema), createTemplate);
router.put('/templates/:templateId', validateObjectIdParam('templateId'), validate(updateDayPlanTemplateSchema), updateTemplate);
router.put(
  '/templates/:templateId/blocks/:blockIndex/description',
  validateObjectIdParam('templateId'),
  (req, res, next) => {
    if (!/^\d+$/.test(req.params.blockIndex)) return next(new ApiError(400, 'Invalid time block index'));
    return next();
  },
  validate(updateBlockDescriptionSchema),
  updateTemplateBlockDescription
);
router.delete('/templates/:templateId', validateObjectIdParam('templateId'), deleteTemplate);
router.post('/plans', validate(createDayPlanSchema), createDayPlan);
router.get('/plans/:dateKey', validateDateKeyParam, getDayPlan);
router.put(
  '/plans/:dateKey/blocks/:blockIndex/description',
  validateDateKeyParam,
  (req, res, next) => {
    if (!/^\d+$/.test(req.params.blockIndex)) return next(new ApiError(400, 'Invalid time block index'));
    return next();
  },
  validate(updateBlockDescriptionSchema),
  updateDayPlanBlockDescription
);
router.put(
  '/plans/:dateKey/blocks/:blockIndex/task',
  validateDateKeyParam,
  (req, res, next) => {
    if (!/^\d+$/.test(req.params.blockIndex)) {
      return next(new ApiError(400, 'Invalid time block index'));
    }
    return next();
  },
  validate(assignDayPlanTaskSchema),
  assignTaskToBlock
);

export default router;
