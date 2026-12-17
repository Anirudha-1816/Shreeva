import { Router } from 'express';
import {
  initProfile,
  getProfile,
  logCigarette,
  logCraving,
  getStats,
  updateProfile,
  resetProgress,
} from '../controllers/smoking.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  cravingLogSchema,
  cigaretteLogSchema,
  initProfileSchema,
  updateProfileSchema,
} from '../validations/smoking.validator.js';

const router = Router();

router.use(auth);

router.post('/profile', validate(initProfileSchema), initProfile);
router.get('/profile', getProfile);
router.post('/log', validate(cigaretteLogSchema), logCigarette);
router.post('/craving', validate(cravingLogSchema), logCraving);
router.get('/stats', getStats);
router.put('/profile', validate(updateProfileSchema), updateProfile);
router.delete('/reset', resetProgress);

export default router;