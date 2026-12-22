import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/modules/auth/models/user.model.js';
import { RefreshToken } from '../src/modules/auth/models/refreshToken.model.js';
import {
  getRefreshCookie,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from '../src/modules/auth/middleware/refreshCookie.js';
import {
  refreshSession,
  revokeRefreshSession,
} from '../src/modules/auth/services/auth.service.js';

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const createRefreshToken = (userId, sessionId, expiresIn = '30d') => jwt.sign(
  { userId, sessionId, tokenType: 'refresh' },
  env.JWT_REFRESH_SECRET,
  { expiresIn }
);

const listen = async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  return server;
};

test('refresh cookies are persistent, HTTP-only, host-only by default, and environment-aware', () => {
  const development = getRefreshCookieOptions({
    nodeEnv: 'development',
    sameSite: 'lax',
  });
  assert.deepEqual(development, {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
  });

  test('credentialed CORS accepts the configured frontend origin', async () => {
    const server = await listen();
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`, {
        headers: { Origin: env.CLIENT_URL },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('access-control-allow-origin'), env.CLIENT_URL);
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  test('refresh endpoint clears the cookie when no valid refresh session exists', async () => {
    const server = await listen();
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          Origin: env.CLIENT_URL,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      assert.equal(response.status, 401);
      assert.match(response.headers.get('set-cookie'), new RegExp(`${REFRESH_COOKIE_NAME}=`));
      assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
      assert.match(response.headers.get('set-cookie'), new RegExp(`Path=${REFRESH_COOKIE_PATH}`));
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  const production = getRefreshCookieOptions({
    nodeEnv: 'production',
    sameSite: 'none',
    domain: '.example.com',
  });
  assert.deepEqual(production, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: REFRESH_COOKIE_PATH,
    domain: '.example.com',
  });
  assert.equal(REFRESH_TOKEN_TTL_MS, 30 * 24 * 60 * 60 * 1000);
});

test('session ID uniqueness excludes legacy refresh records without a session ID', () => {
  const [sessionIdIndex] = RefreshToken.schema.indexes().filter(
    ([fields]) => Object.hasOwn(fields, 'sessionId')
  );
  assert.deepEqual(sessionIdIndex, [
    { sessionId: 1 },
    {
      unique: true,
      partialFilterExpression: { sessionId: { $type: 'string' } },
    },
  ]);
});

test('refresh rejects requests from untrusted origins', async () => {
  const server = await listen();
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: 'https://untrusted.example',
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    assert.equal(response.status, 403);
    assert.match((await response.json()).message, /origin is not allowed/i);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('refresh endpoint rotates the HTTP-only cookie without returning it in JSON', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = 'http-refresh-session';
  const oldRefreshToken = createRefreshToken(userId, sessionId);
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = RefreshToken.findOneAndUpdate;
  User.findById = async () => ({
    _id: userId,
    toObject: () => ({ _id: userId, fullName: 'Test User' }),
  });
  RefreshToken.findOneAndUpdate = async () => ({ sessionId });
  const server = await listen();

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: env.CLIENT_URL,
        Cookie: `${REFRESH_COOKIE_NAME}=${oldRefreshToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    const body = await response.json();
    const cookieHeader = response.headers.get('set-cookie');
    const rotatedToken = cookieHeader.match(new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`))?.[1];

    assert.equal(response.status, 200);
    assert.equal(body.data.user.fullName, 'Test User');
    assert.equal(Object.hasOwn(body.data, 'refreshToken'), false);
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /Max-Age=2592000/i);
    assert.notEqual(rotatedToken, oldRefreshToken);
    assert.equal(jwt.verify(rotatedToken, env.JWT_REFRESH_SECRET).sessionId, sessionId);
  } finally {
    User.findById = originalFindById;
    RefreshToken.findOneAndUpdate = originalFindOneAndUpdate;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('logout revokes and clears the refresh cookie without an access token', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = 'http-logout-session';
  const refreshToken = createRefreshToken(userId, sessionId, '-1s');
  const originalDeleteOne = RefreshToken.deleteOne;
  let filter;
  RefreshToken.deleteOne = async (query) => {
    filter = query;
    return { deletedCount: 1 };
  };
  const server = await listen();

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: env.CLIENT_URL,
        Cookie: `${REFRESH_COOKIE_NAME}=${refreshToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    const cookieHeader = response.headers.get('set-cookie');

    assert.equal(response.status, 200);
    assert.deepEqual(filter, { userId, sessionId });
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /Path=\/api\/v1\/auth/i);
    assert.match(cookieHeader, /Expires=Thu, 01 Jan 1970/i);
  } finally {
    RefreshToken.deleteOne = originalDeleteOne;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('refresh cookie parsing reads only the named cookie and safely decodes it', () => {
  assert.equal(
    getRefreshCookie({
      headers: { cookie: `other=value; ${REFRESH_COOKIE_NAME}=refresh%2Etoken` },
    }),
    'refresh.token'
  );
  assert.equal(getRefreshCookie({ headers: { cookie: 'other=value' } }), null);
});

test('refresh rotates the stored hash atomically and returns no raw token for storage', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = 'test-session-id';
  const oldRefreshToken = createRefreshToken(userId, sessionId);
  const user = {
    _id: userId,
    toObject: () => ({ _id: userId, fullName: 'Test User', password: 'hidden' }),
  };
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = RefreshToken.findOneAndUpdate;
  let filter;
  let update;

  try {
    User.findById = async () => user;
    RefreshToken.findOneAndUpdate = async (query, changes) => {
      filter = query;
      update = changes;
      return { sessionId };
    };

    const result = await refreshSession(oldRefreshToken);
    assert.equal(filter.userId, userId);
    assert.equal(filter.sessionId, sessionId);
    assert.equal(filter.tokenHash, hashToken(oldRefreshToken));
    assert.ok(filter.expiresAt.$gt instanceof Date);
    assert.notEqual(update.$set.tokenHash, oldRefreshToken);
    assert.equal(update.$set.tokenHash, hashToken(result.refreshToken));
    assert.equal(result.user.password, undefined);
    assert.equal(result.user._id, userId);
    assert.equal(jwt.verify(result.refreshToken, env.JWT_REFRESH_SECRET).sessionId, sessionId);
    assert.equal(Object.hasOwn(result, 'refreshToken'), true);
  } finally {
    User.findById = originalFindById;
    RefreshToken.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('expired or already-rotated refresh tokens are rejected', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = RefreshToken.findOneAndUpdate;
  let updateAttempts = 0;

  try {
    User.findById = async () => ({ _id: userId });
    RefreshToken.findOneAndUpdate = async () => {
      updateAttempts += 1;
      return null;
    };

    await assert.rejects(
      refreshSession(createRefreshToken(userId, 'old-session')),
      (error) => error.statusCode === 401
    );
    await assert.rejects(
      refreshSession(createRefreshToken(userId, 'expired-session', '-1s')),
      (error) => error.statusCode === 401
    );
    assert.equal(updateAttempts, 1);
  } finally {
    User.findById = originalFindById;
    RefreshToken.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('logout revokes the refresh session by its signed session ID', async () => {
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = 'logout-session-id';
  const originalDeleteOne = RefreshToken.deleteOne;
  let filter;

  try {
    RefreshToken.deleteOne = async (query) => {
      filter = query;
      return { deletedCount: 1 };
    };

    await revokeRefreshSession(createRefreshToken(userId, sessionId, '-1s'));
    assert.deepEqual(filter, { userId, sessionId });
  } finally {
    RefreshToken.deleteOne = originalDeleteOne;
  }
});
