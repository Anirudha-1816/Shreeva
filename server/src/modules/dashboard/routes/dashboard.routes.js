import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import {
  getDashboard,
  getDashboardAnalytics,
} from '../controllers/dashboard.controller.js';

const router = Router();

router.use(auth);
router.get('/analytics', getDashboardAnalytics);
router.get('/', getDashboard);

export default router;
