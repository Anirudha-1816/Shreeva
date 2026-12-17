import { Router } from 'express';
import {
  getSettings,
  updateSettings,
  toggleModule,
  exportData,
  deleteAccount,
} from '../controllers/settings.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { toggleModuleSchema, updateSettingsSchema } from '../validations/settings.validator.js';

const router = Router();

router.use(auth);

router.get('/', getSettings);
router.put('/', validate(updateSettingsSchema), updateSettings);
router.patch('/modules/:module', validate(toggleModuleSchema), toggleModule);
router.get('/export', exportData);
router.delete('/', deleteAccount);

export default router;