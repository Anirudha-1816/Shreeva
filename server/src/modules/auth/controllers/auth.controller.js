import { asyncHandler } from '../../../utils/asyncHandler.js';
import { signup as signupService, login as loginService, refreshTokens, logout as logoutService } from '../services/auth.service.js';

const isProduction = process.env.NODE_ENV === 'production';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'strict',
};

const REFRESH_COOKIE_OPTIONS = {
  ...COOKIE_OPTIONS,
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const ACCESS_COOKIE_OPTIONS = {
  ...COOKIE_OPTIONS,
  path: '/',
  maxAge: 15 * 60 * 1000,
};

const clearAuthCookies = (res) => {
  res.clearCookie('accessToken', { ...COOKIE_OPTIONS, path: '/' });
  res.clearCookie('refreshToken', { ...COOKIE_OPTIONS, path: '/api/v1/auth' });
};

export const signup = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await signupService(req.body);
  res.cookie('accessToken', accessToken, ACCESS_COOKIE_OPTIONS);
  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  res.status(201).json({
    success: true,
    data: { user },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await loginService(email, password);
  res.cookie('accessToken', accessToken, ACCESS_COOKIE_OPTIONS);
  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies.refreshToken;
  try {
    const { accessToken, refreshToken: newRefreshToken } = await refreshTokens(rawRefreshToken);
    res.cookie('accessToken', accessToken, ACCESS_COOKIE_OPTIONS);
    res.cookie('refreshToken', newRefreshToken, REFRESH_COOKIE_OPTIONS);
  } catch (error) {
    if (error.statusCode === 401) clearAuthCookies(res);
    throw error;
  }
  res.status(200).json({
    success: true,
    data: { refreshed: true },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies.refreshToken;
  await logoutService(rawRefreshToken);
  clearAuthCookies(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: req.user,
  });
});
