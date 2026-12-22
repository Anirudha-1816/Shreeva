import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { auth } from '../src/middleware/auth.middleware.js';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import leaderboardRoutes from '../src/modules/leaderboard/routes/leaderboard.routes.js';
import { getLeaderboardProfilePhoto } from '../src/modules/leaderboard/services/leaderboardService.js';

test('leaderboard profile photo route is authenticated', () => {
  const authLayer = leaderboardRoutes.stack.find((layer) => layer.handle === auth);
  const photoRoute = leaderboardRoutes.stack.find(
    (layer) => layer.route?.path === '/users/:userId/profile-photo'
  );

  assert.ok(authLayer);
  assert.ok(photoRoute);
});

test('leaderboard profile photos are unavailable when visibility is disabled', async () => {
  const originalFindOne = UserSettings.findOne;
  const userId = new mongoose.Types.ObjectId();
  let filter;
  UserSettings.findOne = (query) => {
    filter = query;
    return {
      select: () => ({
        lean: async () => ({ leaderboardVisibility: false }),
      }),
    };
  };

  try {
    await assert.rejects(
      getLeaderboardProfilePhoto(userId),
      (error) => error.statusCode === 404
    );
    assert.deepEqual(filter, { userId });
  } finally {
    UserSettings.findOne = originalFindOne;
  }
});
