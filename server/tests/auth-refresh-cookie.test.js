import test from 'node:test';
import assert from 'node:assert/strict';
import { RefreshToken } from '../src/modules/auth/models/refreshToken.model.js';
import { refresh } from '../src/modules/auth/controllers/auth.controller.js';

const invokeRefresh = (refreshToken) => new Promise((resolve, reject) => {
  const clearedCookies = [];
  const timer = setTimeout(() => reject(new Error('Refresh controller did not respond')), 1000);

  refresh(
    { cookies: refreshToken ? { refreshToken } : {} },
    {
      clearCookie: (name, options) => clearedCookies.push({ name, options }),
      cookie: () => reject(new Error('A failed refresh must not create cookies')),
    },
    (error) => {
      clearTimeout(timer);
      resolve({ error, clearedCookies });
    }
  );
});

test('refresh rejects missing or invalid tokens and clears auth cookies with matching paths', async () => {
  const originalFindOne = RefreshToken.findOne;
  RefreshToken.findOne = async () => null;

  try {
    for (const refreshToken of [undefined, 'invalid-refresh-token']) {
      const { error, clearedCookies } = await invokeRefresh(refreshToken);
      assert.equal(error.statusCode, 401);
      assert.match(error.message, /Refresh token missing|Invalid or expired refresh token/);
      assert.deepEqual(
        clearedCookies.map(({ name, options }) => [name, options.path]),
        [
          ['accessToken', '/'],
          ['refreshToken', '/api/v1/auth'],
        ]
      );
    }
  } finally {
    RefreshToken.findOne = originalFindOne;
  }
});
