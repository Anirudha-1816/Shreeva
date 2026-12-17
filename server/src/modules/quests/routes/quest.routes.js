import { Router } from 'express';
import { getTodaysQuests, completeQuest, getWeeklyChallenge } from '../controllers/quest.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';

const router = Router();

router.use(auth);

router.get('/daily', getTodaysQuests);
router.post('/:questKey/complete', completeQuest);
router.get('/weekly', getWeeklyChallenge);

export default router;