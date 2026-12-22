import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ApiError } from '../../../utils/ApiError.js';
import {
  signup as signupService,
  login as loginService,
  refreshSession,
  revokeRefreshSession,
} from '../services/auth.service.js';
import * as profilePhotoService from '../services/profilePhotoService.js';
import { detectProfilePhotoMimeType } from '../middleware/profilePhotoUpload.js';
import {
  clearRefreshCookie,
  getRefreshCookie,
  setRefreshCookie,
} from '../middleware/refreshCookie.js';

export const signup = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await signupService(req.body);
  setRefreshCookie(res, refreshToken);
  res.set('Cache-Control', 'no-store');
  res.status(201).json({
    success: true,
    data: { user, accessToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await loginService(email, password);
  setRefreshCookie(res, refreshToken);
  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    data: { user, accessToken },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  let session;
  try {
    session = await refreshSession(getRefreshCookie(req));
  } catch (error) {
    if (error.statusCode === 401) clearRefreshCookie(res);
    throw error;
  }

  setRefreshCookie(res, session.refreshToken);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    data: { user: session.user, accessToken: session.accessToken },
  });
});

export const logout = asyncHandler(async (req, res) => {
  try {
    await revokeRefreshSession(getRefreshCookie(req));
  } finally {
    clearRefreshCookie(res);
  }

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

export const uploadProfilePhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose a profile photo to upload.');
  detectProfilePhotoMimeType(req.file.buffer);
  const profilePhoto = await profilePhotoService.saveProfilePhoto(req.user._id, req.file);
  res.json({ success: true, data: { profilePhoto } });
});

export const getProfilePhoto = asyncHandler(async (req, res) => {
  const { buffer, mimeType } = await profilePhotoService.getProfilePhoto(req.user._id);
  res
    .status(200)
    .set({
      'Cache-Control': 'private, no-store, max-age=0',
      'Content-Length': String(buffer.length),
      'Content-Type': mimeType,
      'Content-Disposition': 'inline',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(buffer);
});
