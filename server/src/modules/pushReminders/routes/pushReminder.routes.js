import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import {
  getPushConfiguration,
  getSubscriptionStatus,
  removeSubscription,
  saveSubscription,
} from '../controllers/pushReminder.controller.js';
import {
  removePushSubscriptionSchema,
  savePushSubscriptionSchema,
} from '../validations/pushReminder.validator.js';

const router = Router();

router.get('/configuration', getPushConfiguration);
router.use(auth);
router.get('/subscription', getSubscriptionStatus);
router.post('/subscription', validate(savePushSubscriptionSchema), saveSubscription);
router.delete('/subscription', validate(removePushSubscriptionSchema), removeSubscription);

export default router;
