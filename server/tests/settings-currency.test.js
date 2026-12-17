import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/modules/auth/models/user.model.js';
import { UserSettings } from '../src/modules/settings/models/userSettings.model.js';
import { getSettings } from '../src/modules/settings/services/settingsService.js';

test('new settings preserve the existing user currency and preferences', async () => {
  const originalFindOne = UserSettings.findOne;
  const originalFindById = User.findById;
  const originalCreate = UserSettings.create;
  const createdSettings = {};

  UserSettings.findOne = async () => null;
  User.findById = () => ({
    select: async () => ({ currency: 'USD', units: 'imperial', timezone: 'America/Los_Angeles' }),
  });
  UserSettings.create = async (settings) => Object.assign(createdSettings, settings);

  try {
    const settings = await getSettings('507f1f77bcf86cd799439011');
    assert.equal(settings.currency, 'USD');
    assert.equal(settings.units, 'imperial');
    assert.equal(settings.timezone, 'America/Los_Angeles');
  } finally {
    UserSettings.findOne = originalFindOne;
    User.findById = originalFindById;
    UserSettings.create = originalCreate;
  }
});

test('existing user settings remain authoritative', async () => {
  const originalFindOne = UserSettings.findOne;
  const originalFindById = User.findById;
  const existingSettings = { currency: 'EUR' };
  UserSettings.findOne = async () => existingSettings;
  User.findById = () => {
    throw new Error('Legacy user currency should not override saved settings');
  };

  try {
    assert.equal(await getSettings('507f1f77bcf86cd799439011'), existingSettings);
  } finally {
    UserSettings.findOne = originalFindOne;
    User.findById = originalFindById;
  }
});
