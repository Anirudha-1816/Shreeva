import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextTheme,
  readThemePreference,
  saveThemePreference,
} from '../src/hooks/themePreferences.js';

const createStorage = (initialEntries = []) => {
  const values = new Map(initialEntries);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};

test('dark is the default unless a supported preference was saved', () => {
  assert.equal(readThemePreference(createStorage()), 'dark');
  assert.equal(readThemePreference(createStorage([['shreeva-theme', 'invalid']])), 'dark');
  assert.equal(readThemePreference(createStorage([['shreeva-theme', 'light']])), 'light');
});

test('theme preference persists and toggles between light and dark', () => {
  const storage = createStorage();
  saveThemePreference('light', storage);

  assert.equal(readThemePreference(storage), 'light');
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
});
