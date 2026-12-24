# Shreeva - Personal Life Operating System

**Manage Your Life. Master Your Habits. Level Up Yourself.**

Shreeva is a MERN Progressive Web App for tracking daily activities, personal goals, and progress. The backend contains APIs for the listed modules; the current client UI is still partial and is not yet a complete production release.

## Features

- **Public landing**: Responsive mobile and desktop landing layouts at `/`, shown after the animated startup splash
- **Finance**: Income/expenses, budgets, savings goals, and CSV export
- **Habits**: Build habits and quit habits with streak tracking
- **Tasks**: Full task management with subtasks, priorities, tags, and recurring rules
- **Smoking**: Reduce mode and Quit mode with craving tracking
- **Food & Water**: Meal logging with nutrition, daily water goal tracker
- **Fitness**: Exercise library, workout logging with sets/reps, and body metrics
- **Sleep**: Log bedtime/wake time, quality rating, trends
- **Journal**: Private diary entries with mood tracking
- **Notes**: Private notes with tags, pinning, and archiving
- **Goals**: SMART goals with milestones and progress tracking
- **Daily quests**: Challenges based on enabled modules, with XP rewards
- **Reviews**: Daily and weekly reflection with XP rewards
- **Gamification**: XP system, levels, streaks, achievements, leaderboards
- **Settings**: Profile, general preferences, module visibility, PWA installation, and reminder opt-in
- **Daily reminders (under development)**: Optional push notification at 12:30 PM Asia/Kolkata to update daily logs

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | React + Vite, Tailwind CSS, React Router |
| Server state | TanStack Query |
| Auth state | React Context |
| Animation | Framer Motion |
| Backend | Node.js, Express |
| Database | MongoDB + Mongoose |
| Auth | 15-minute in-memory JWT access tokens and rotating 30-day refresh tokens in HTTP-only cookies |
| Appearance | Light/dark theme toggle in Settings; preference persists in the browser |
| Finance | Indian rupees (INR) only |

## Prerequisites

- Node.js 20.19+
- MongoDB 6+ configured as a replica set (or MongoDB Atlas)
- npm 9+

## Installation

```bash
# Clone the repo
git clone <repo-url>
cd sheeva

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install

# Create server/.env from server/.env.example
# On PowerShell:
Copy-Item ..\server\.env.example ..\server\.env
# Configure MongoDB before starting the backend. Development generates
# ephemeral JWT secrets if blank; set both unique secrets in production.
```

## Environment Variables

```bash
# Required
MONGO_URI=mongodb://localhost:27017/sheeva
JWT_ACCESS_SECRET=<unique-random-secret-at-least-32-characters>
JWT_REFRESH_SECRET=<different-unique-random-secret-at-least-32-characters>

# Optional
PORT=5000
CLIENT_URL=http://localhost:5173
CLIENT_URLS=
NODE_ENV=development
AUTH_COOKIE_SAME_SITE=
AUTH_COOKIE_DOMAIN=
```

For production, set `CLIENT_URL` to the exact frontend origin and `CLIENT_URLS` to any additional trusted origins as a comma-separated list. Set both JWT secrets to different random values of at least 32 characters, `NODE_ENV=production`, and use HTTPS. The Vercel rewrite in `client/vercel.json` proxies `/api/*` to the Render API so browser requests and refresh cookies remain same-origin; do not set `VITE_API_URL` for this deployment. Keep `AUTH_COOKIE_SAME_SITE=lax` for this same-origin setup. Direct cross-site API requests require `SameSite=None; Secure`, but browser third-party-cookie restrictions can still prevent persistent sessions. `AUTH_COOKIE_DOMAIN` is optional; leave it unset for a safer host-only cookie unless both services need a shared parent domain.

The client restores authentication at startup by calling `/api/v1/auth/refresh`. The server rotates the refresh token stored in the HTTP-only cookie and returns a short-lived access token, held only in JavaScript memory and sent as a Bearer header. Refresh tokens are hashed in MongoDB and are never returned to JavaScript. Development secrets are ephemeral when left blank, so a backend restart invalidates development sessions; configure stable secrets to avoid that. Browsers that block third-party cookies may require serving the frontend and API on the same site.

## Running locally

```bash
# Terminal 1: Start the backend
cd server
npm start

# Terminal 2: Start the frontend
cd client
npm run dev
```

The backend defaults to port 5000 (or the `PORT` value in `server/.env`). Vite proxies `/api` requests to that configured backend port. The client runs on port 5173.

## API Documentation

The API is available at `http://localhost:5000/api/v1/`:

- `POST /api/v1/auth/signup` - Create account
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/logout` - Logout
- `POST /api/v1/auth/refresh` - Rotate the refresh cookie and issue a new access token
- `GET /api/v1/auth/me` - Get current user
- `GET /api/v1/push-reminders/configuration` - Get public push configuration
- `GET /api/v1/push-reminders/subscription` - Get the signed-in user's reminder status
- `POST /api/v1/push-reminders/subscription` - Save a push subscription
- `DELETE /api/v1/push-reminders/subscription` - Disable reminders for the account or remove a subscription
- `GET /api/v1/quests/daily` - Get or generate today's quests
- `POST /api/v1/quests/:questKey/complete` - Claim a quest after its requirements are met
- `GET /api/v1/quests/weekly` - Get a weekly challenge
- `GET /api/v1/tasks` - Get tasks (supports filtering)
- `POST /api/v1/tasks` - Create task
- `POST /api/v1/tasks/:id/complete` - Complete task
- `GET /api/v1/habits` - Get habits
- `POST /api/v1/habits` - Create habit
- `POST /api/v1/habits/:habitId/log` - Log habit completion
- `GET /api/v1/finance/transactions` - Get transactions
- `POST /api/v1/finance/transactions` - Create transaction
- `GET /api/v1/journal` - Get diary entries
- `POST /api/v1/journal` - Create entry
- And many more...

## Running Tests

```bash
# Backend
cd server
npm test

# Client
cd ../client
npm test
npm run lint
npm run build
```

The server suite includes unit, route, validation, and HTTP-level tests. The client suite contains focused unit tests. Full browser end-to-end flows still need coverage.

## Production Deployment

### With PM2

```bash
# Build client
cd client
npm run build

# Start server with PM2
cd ../server
pm2 start ecosystem.config.cjs
```

### With Nginx

See `deploy/nginx.conf` for the complete configuration.

## PWA Support

Shreeva is a Progressive Web App:
- Installable from browser
- Settings includes an install action with browser-specific instructions when the native install prompt is unavailable
- App shell and static build assets cached for instant loading
- Authenticated API responses are not cached for offline use
- The existing Workbox service worker displays push reminders; the browser asks for permission only after a user enables reminders in Settings.

### Daily push reminders

Daily reminders are marked under development in Settings and require a configured backend before they can be enabled. Generate a VAPID key pair in the `server` directory with `npx web-push generate-vapid-keys`. Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in `server/.env` and the production server's secret environment. The public key is served to the client; keep the private key secret. All three values are required in production. Without them, reminders are disabled in development.

The backend schedules reminders at 12:30 PM Asia/Kolkata and uses MongoDB's unique per-user/per-day delivery record to prevent duplicate sends. The backend must run as a continuously available Node.js process for the schedule to execute; serverless deployments need a persistent worker or an external scheduler. Push delivery while the browser is closed depends on browser and operating-system support.

## Security Features

- bcrypt password hashing (cost 12)
- HTTP-only refresh cookies with environment-aware Secure and SameSite settings
- Rotating refresh tokens stored only as hashes
- Trusted-origin checks and credentialed CORS allowlisting
- Rate limiting on authentication endpoints
- Rejection of MongoDB operator and dotted input keys
- Helmet headers
- CORS allowlist

## XP System

| Action | XP |
|--------|-----|
| Complete a task | 10 (15 for high priority) |
| Log a habit | 10 |
| Complete all of today's habits | +25 bonus |
| Complete a workout | 25 |
| New personal record | +15 bonus |
| Hit the daily water goal | 10 |
| Write a diary entry | 10 |
| Complete the daily review | 15 |
| Complete the weekly review | 40 |
| ... and more! |

Daily XP cap: 500 XP

## Development Status

See PROGRESS.md for current status.

## License

MIT