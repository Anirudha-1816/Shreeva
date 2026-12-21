import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/modules/auth/models/user.model.js';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import { getSettings } from '../src/modules/settings/services/settingsService.js';

test('new settings preserve measurement and timezone preferences without currency', async () => {
  const originalFindOne = UserSettings.findOne;
  const originalFindById = User.findById;
  const originalCreate = UserSettings.create;
  const createdSettings = {};

  UserSettings.findOne = async () => null;
  User.findById = () => ({
    select: async (fields) => {
      assert.equal(fields, 'units timezone');
      return { units: 'imperial', timezone: 'America/Los_Angeles' };
    },
  });
  UserSettings.create = async (settings) => Object.assign(createdSettings, settings);

  try {
    const settings = await getSettings('507f1f77bcf86cd799439011');
    assert.equal(settings.units, 'imperial');
    assert.equal(settings.timezone, 'America/Los_Angeles');
    assert.equal(Object.hasOwn(settings, 'currency'), false);
  } finally {
    UserSettings.findOne = originalFindOne;
    User.findById = originalFindById;
    UserSettings.create = originalCreate;
  }
});

test('existing user settings remain authoritative', async () => {
  const originalFindOne = UserSettings.findOne;
  const originalFindById = User.findById;
  const existingSettings = { units: 'metric' };
  UserSettings.findOne = async () => existingSettings;
  User.findById = () => {
    throw new Error('The saved settings record should be returned without a user lookup');
  };

  try {
    assert.equal(await getSettings('507f1f77bcf86cd799439011'), existingSettings);
  } finally {
    UserSettings.findOne = originalFindOne;
    User.findById = originalFindById;
  }
});
