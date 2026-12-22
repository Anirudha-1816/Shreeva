import { Router } from 'express';
import {
  signup,
  login,
  logout,
  refresh,
  getMe,
  uploadProfilePhoto as saveProfilePhoto,
  getProfilePhoto,
} from '../controllers/auth.controller.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { trustedClientOrigin } from '../../../middleware/trustedClientOrigin.middleware.js';
import { signupSchema, loginSchema } from '../validations/auth.validator.js';
import { uploadProfilePhoto } from '../middleware/profilePhotoUpload.js';
import rateLimit from 'express-rate-limit';

// Stricter rate limiter for mutation auth endpoints (login, signup, logout)
const authMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 auth mutation requests per windowMs
  message: {
    success: false,
    message: 'Too many authentication requests, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Lenient rate limiter for read auth endpoint (GET /me)
const authReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60, // limit each IP to 60 read requests per windowMs (4/min - reasonable for auth checks)
  message: {
    success: false,
    message: 'Too many authentication check requests, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const authRefreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: {
    success: false,
    message: 'Too many session refresh requests, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const router = Router();

router.post('/signup', trustedClientOrigin, authMutationLimiter, validate(signupSchema), signup);
router.post('/login', trustedClientOrigin, authMutationLimiter, validate(loginSchema), login);
router.post('/logout', trustedClientOrigin, authMutationLimiter, logout);
router.post('/refresh', trustedClientOrigin, authRefreshLimiter, refresh);
router.get('/me', authReadLimiter, auth, getMe);
router.get('/me/profile-photo', authReadLimiter, auth, getProfilePhoto);
router.put('/me/profile-photo', authMutationLimiter, auth, uploadProfilePhoto, saveProfilePhoto);

export default router;
