import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { ApiError } from '../../../utils/ApiError.js';
import { env } from '../../../config/env.js';

const ACCESS_SECRET = env.JWT_ACCESS_SECRET;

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

  const accessToken = generateAccessToken(user._id);
  return { user: sanitizeUser(user), accessToken };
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

  const accessToken = generateAccessToken(user._id);
  return { user: sanitizeUser(user), accessToken };
};