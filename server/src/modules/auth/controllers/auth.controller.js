import { asyncHandler } from '../../../utils/asyncHandler.js';
import { signup as signupService, login as loginService } from '../services/auth.service.js';

export const signup = asyncHandler(async (req, res) => {
  const { user, accessToken } = await signupService(req.body);
  res.status(201).json({
    success: true,
    data: { user, accessToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken } = await loginService(email, password);
  res.status(200).json({
    success: true,
    data: { user, accessToken },
  });
});

export const logout = asyncHandler(async (_req, res) => {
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
