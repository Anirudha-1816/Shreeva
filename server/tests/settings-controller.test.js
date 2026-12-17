import test from 'node:test';
import assert from 'node:assert/strict';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import { getSettings } from '../src/modules/settings/controllers/settings.controller.js';

test('settings controller passes the authenticated user ID and sends the API envelope', async () => {
  const originalFindOne = UserSettings.findOne;
  const userId = '507f1f77bcf86cd799439011';
  const settings = { currency: 'USD', enabledModules: [] };
  let query;
  let timer;
  UserSettings.findOne = async (filter) => {
    query = filter;
    return settings;
  };

  try {
    const responsePromise = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Settings controller did not send a response')), 1000);
      getSettings(
        { user: { _id: userId } },
        { json: resolve },
        reject
      );
    });

    const response = await responsePromise;
    assert.deepEqual(query, { userId });
    assert.deepEqual(response, { success: true, data: settings });
  } finally {
    clearTimeout(timer);
    UserSettings.findOne = originalFindOne;
  }
});
