import test from 'node:test';
import assert from 'node:assert/strict';
import { readAccessToken, writeAccessToken } from '../src/api/accessTokenStorage.js';

const createStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};

test('access token can be restored from tab session storage', () => {
  const storage = createStorage();
  writeAccessToken('valid-access-token', storage);

  assert.equal(readAccessToken(storage), 'valid-access-token');
});

test('clearing the access token removes it from tab session storage', () => {
  const storage = createStorage();
  writeAccessToken('valid-access-token', storage);
  writeAccessToken(null, storage);

  assert.equal(readAccessToken(storage), null);
});
