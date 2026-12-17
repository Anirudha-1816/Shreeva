import { Router } from 'express';
import { signup, login, refresh, logout, getMe } from '../controllers/auth.controller.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { signupSchema, loginSchema } from '../validations/auth.validator.js';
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

const router = Router();

router.post('/signup', authMutationLimiter, validate(signupSchema), signup);
router.post('/login', authMutationLimiter, validate(loginSchema), login);
router.post('/refresh', authMutationLimiter, refresh);
router.post('/logout', authMutationLimiter, logout);
router.get('/me', authReadLimiter, auth, getMe);

export default router;
