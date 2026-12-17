import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { ApiError } from '../../../utils/ApiError.js';
import { env } from '../../../config/env.js';

const ACCESS_SECRET = env.JWT_ACCESS_SECRET;

const sanitizeUser = (user) => {
  const u = user.toObject ? user.toObject() : user;
  delete u.password;
  return u;
};

const generateTokens = async (userId) => {
  const accessToken = jwt.sign({ userId }, ACCESS_SECRET, { expiresIn: '15m' });
  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId,
    tokenHash,
    expiresAt,
  });

  return { accessToken, refreshToken: rawRefreshToken };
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

  const tokens = await generateTokens(user._id);
  return { user: sanitizeUser(user), ...tokens };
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

  const tokens = await generateTokens(user._id);
  return { user: sanitizeUser(user), ...tokens };
};

export const refreshTokens = async (rawRefreshToken) => {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token missing');
  }
  const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
  const storedToken = await RefreshToken.findOne({ tokenHash, revoked: false });

  if (!storedToken || storedToken.expiresAt < new Date()) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  // Revoke current token (rotation)
  storedToken.revoked = true;
  await storedToken.save();

  // Generate new tokens
  const tokens = await generateTokens(storedToken.userId);
  return tokens;
};

export const logout = async (rawRefreshToken) => {
  if (!rawRefreshToken) return;
  const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
  await RefreshToken.updateOne({ tokenHash }, { revoked: true });
};