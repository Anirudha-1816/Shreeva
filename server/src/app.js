import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { errorHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';
import { isTrustedClientOrigin } from './config/clientOrigins.js';
import authRoutes from './modules/auth/routes/auth.routes.js';
import taskRoutes from './modules/tasks/routes/task.routes.js';
import habitRoutes from './modules/habits/routes/habit.routes.js';
import financeRoutes from './modules/finance/routes/finance.routes.js';
import foodRoutes from './modules/food/routes/food.routes.js';
import smokingRoutes from './modules/smoking/routes/smoking.routes.js';
import sleepRoutes from './modules/sleep/routes/sleep.routes.js';
import journalRoutes from './modules/journal/routes/journal.routes.js';
import reviewRoutes from './modules/reviews/routes/review.routes.js';
import noteRoutes from './modules/notes/routes/note.routes.js';
import goalRoutes from './modules/goals/routes/goal.routes.js';
import settingsRoutes from './modules/settings/routes/settings.routes.js';
import questRoutes from './modules/quests/routes/quest.routes.js';
import leaderboardRoutes from './modules/leaderboard/routes/leaderboard.routes.js';
import fitnessRoutes from './modules/fitness/routes/fitness.routes.js';
import dashboardRoutes from './modules/dashboard/routes/dashboard.routes.js';
import pushReminderRoutes from './modules/pushReminders/routes/pushReminder.routes.js';

dotenv.config();

const app = express();

// Security middleware
app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => callback(null, origin ? isTrustedClientOrigin(origin) : false),
    credentials: true,
    exposedHeaders: ['Retry-After'],
  }));

app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, status: 'UP', timestamp: new Date().toISOString() });
});

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // allow normal SPA usage while retaining an IP-based abuse limit
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
  skip: (req) => req.path.startsWith('/api/v1/auth/'),
});
app.use(limiter);


app.use(express.json({ limit: '10kb' }));
app.use((req, res, next) => {
  const containsUnsafeKey = (value) => {
    if (!value || typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.some(containsUnsafeKey);

    return Object.entries(value).some(([key, child]) =>
      key.startsWith('$')
      || key.includes('.')
      || ['__proto__', 'constructor', 'prototype'].includes(key)
      || containsUnsafeKey(child)
    );
  };

  if ([req.body, req.query, req.params].some(containsUnsafeKey)) {
    return next(new ApiError(400, 'Request contains unsupported field names'));
  }
  next();
});
// Landing content routes
app.get('/api/v1/landing/hero', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      title: "MANAGE YOUR LIFE. MASTER YOUR HABITS.",
      subtitle: "Level up yourself with a complete personal operating system built around discipline.",
      ctaText: "Get Started",
      scrollLabel: "Scroll down"
    }
  });
});

app.get('/api/v1/landing/quote', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      quote: "Show up. Finish what you start.",
      author: "Shreeva Philosophy",
      supportingText: "Discipline is choosing between what you want now and what you want most."
    }
  });
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/habits', habitRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/food', foodRoutes);
app.use('/api/v1/smoking', smokingRoutes);
app.use('/api/v1/sleep', sleepRoutes);
app.use('/api/v1/journal', journalRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/notes', noteRoutes);
app.use('/api/v1/goals', goalRoutes);
app.use('/api/v1/quests', questRoutes);
app.use('/api/v1/leaderboard', leaderboardRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/fitness', fitnessRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/push-reminders', pushReminderRoutes);

app.use('/api', (req, res, next) => {
  next(new ApiError(404, 'API endpoint not found'));
});

app.use(errorHandler);

export default app;
