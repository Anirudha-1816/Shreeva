import bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { ApiError } from '../../../utils/ApiError.js';
import { env } from '../../../config/env.js';
import { REFRESH_TOKEN_TTL_MS } from '../middleware/refreshCookie.js';

const ACCESS_SECRET = env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = env.JWT_REFRESH_SECRET;

const sanitizeUser = (user) => {
  const u = user.toObject ? user.toObject() : user;
  delete u.password;
  return u;
};

const generateAccessToken = (userId) => jwt.sign(
  { userId },
  ACCESS_SECRET,
  { expiresIn: env.JWT_ACCESS_EXPIRY }
);

const hashRefreshToken = (token) => createHash('sha256').update(token).digest('hex');

const generateRefreshToken = (userId, sessionId) => jwt.sign(
  { userId: userId.toString(), sessionId, tokenType: 'refresh', jti: randomUUID() },
  REFRESH_SECRET,
  { expiresIn: env.JWT_REFRESH_EXPIRY }
);

const createAuthSession = async (user) => {
  const sessionId = randomUUID();
  const refreshToken = generateRefreshToken(user._id, sessionId);
  await RefreshToken.create({
    userId: user._id,
    sessionId,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return {
    user: sanitizeUser(user),
    accessToken: generateAccessToken(user._id),
    refreshToken,
  };
};

export const signup = async (userData) => {
  const existing = await User.findOne({ email: userData.email });
  if (existing) {
    throw new ApiError(409, 'Email address already registered');
  }

  const hashedPassword = await bcrypt.hash(userData.password, env.BCRYPT_COST);
  const user = await User.create({
    fullName: userData.fullName,
    email: userData.email,
    password: hashedPassword,
    dob: userData.dob,
    city: userData.city,
  });

  return createAuthSession(user);
};

export const login = async (email, password) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  return createAuthSession(user);
};

export const refreshSession = async (refreshToken) => {
  if (!refreshToken) throw new ApiError(401, 'Refresh token missing');

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, REFRESH_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }
  if (
    decoded.tokenType !== 'refresh'
    || typeof decoded.userId !== 'string'
    || typeof decoded.sessionId !== 'string'
  ) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    await RefreshToken.deleteOne({ userId: decoded.userId, sessionId: decoded.sessionId });
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const nextRefreshToken = generateRefreshToken(user._id, decoded.sessionId);
  const rotatedSession = await RefreshToken.findOneAndUpdate(
    {
      userId: user._id,
      sessionId: decoded.sessionId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        tokenHash: hashRefreshToken(nextRefreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    },
    { returnDocument: 'after', runValidators: true }
  );
  if (!rotatedSession) throw new ApiError(401, 'Invalid or expired refresh token');

  return {
    user: sanitizeUser(user),
    accessToken: generateAccessToken(user._id),
    refreshToken: nextRefreshToken,
  };
};

export const revokeRefreshSession = async (refreshToken) => {
  if (!refreshToken) return;

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, REFRESH_SECRET, { ignoreExpiration: true });
  } catch {
    decoded = null;
  }

  if (
    decoded?.tokenType === 'refresh'
    && typeof decoded.userId === 'string'
    && typeof decoded.sessionId === 'string'
  ) {
    await RefreshToken.deleteOne({ userId: decoded.userId, sessionId: decoded.sessionId });
    return;
  }

  await RefreshToken.deleteOne({ tokenHash: hashRefreshToken(refreshToken) });
};