import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as settingsService from '../services/settingsService.js';

const isProduction = process.env.NODE_ENV === 'production';
const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'strict',
};

export const deleteAccount = asyncHandler(async (req, res) => {
  await settingsService.deleteAccount(req.user._id);
  res.clearCookie('accessToken', { ...CLEAR_COOKIE_OPTIONS, path: '/' });
  res.clearCookie('refreshToken', { ...CLEAR_COOKIE_OPTIONS, path: '/api/v1/auth' });
  res.json({
    success: true,
    message: 'Account deleted',
  });
});

export const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getSettings(req.user._id);
  res.json({ success: true, data: settings });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateSettings(req.user._id, req.body);
  res.json({ success: true, data: settings });
});

export const toggleModule = asyncHandler(async (req, res) => {
  const settings = await settingsService.toggleModule(
    req.user._id,
    req.params.module,
    req.body.enabled
  );
  res.json({ success: true, data: settings });
});

export const exportData = asyncHandler(async (req, res) => {
  const data = await settingsService.exportData(req.user._id);
  res.json({ success: true, data });
});