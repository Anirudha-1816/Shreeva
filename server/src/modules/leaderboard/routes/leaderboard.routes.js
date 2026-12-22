import { Router } from 'express';
import {
  getLeaderboard,
  getUserRanking,
  getLeaderboardProfilePhoto,
} from '../controllers/leaderboard.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';

const router = Router();

router.use(auth);

router.get('/', getLeaderboard);
router.get('/me', getUserRanking);
router.get('/users/:userId/profile-photo', getLeaderboardProfilePhoto);

export default router;