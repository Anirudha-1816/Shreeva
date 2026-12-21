import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { User } from '../src/modules/auth/models/user.model.js';
import { auth } from '../src/middleware/auth.middleware.js';
import { env } from '../src/config/env.js';

const invokeAuth = (authorization) => new Promise((resolve) => {
  const req = { headers: authorization ? { authorization } : {} };
  auth(req, {}, (error) => resolve({ error, req }));
});

test('auth middleware requires a valid bearer JWT and attaches its user', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const user = { _id: userId };
  const originalFindById = User.findById;

  try {
    User.findById = async (id) => {
      assert.equal(String(id), userId);
      return user;
    };

    const validToken = jwt.sign({ userId }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const validResult = await invokeAuth(`Bearer ${validToken}`);
    assert.equal(validResult.error, undefined);
    assert.equal(validResult.req.user, user);

    const missingResult = await invokeAuth(undefined);
    assert.equal(missingResult.error.statusCode, 401);
    assert.equal(missingResult.error.message, 'Authentication token missing');

    const invalidResult = await invokeAuth('Bearer invalid-token');
    assert.equal(invalidResult.error.statusCode, 401);
    assert.equal(invalidResult.error.message, 'Invalid or expired access token');

    const expiredToken = jwt.sign({ userId }, env.JWT_ACCESS_SECRET, { expiresIn: '-1s' });
    const expiredResult = await invokeAuth(`Bearer ${expiredToken}`);
    assert.equal(expiredResult.error.statusCode, 401);
    assert.equal(expiredResult.error.message, 'Invalid or expired access token');
  } finally {
    User.findById = originalFindById;
  }
});
