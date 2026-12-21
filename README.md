# Shreeva - Personal Life Operating System

**Manage Your Life. Master Your Habits. Level Up Yourself.**

Shreeva is a MERN Progressive Web App for tracking daily activities, personal goals, and progress. The backend contains APIs for the listed modules; the current client UI is still partial and is not yet a complete production release.

## Features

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
- **Reviews**: Daily and weekly reflection with XP rewards
- **Gamification**: XP system, levels, streaks, achievements, leaderboards

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | React + Vite, Tailwind CSS, React Router |
| Server state | TanStack Query |
| Auth state | React Context |
| Animation | Framer Motion |
| Backend | Node.js, Express |
| Database | MongoDB + Mongoose |
| Auth | 15-minute JWT access tokens held in tab-scoped session storage and sent as Bearer authorization |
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
# Configure MongoDB before starting the backend. Development generates an
# ephemeral JWT access secret if blank; set a unique secret in production.
```

## Environment Variables

```bash
# Required
MONGO_URI=mongodb://localhost:27017/sheeva
JWT_ACCESS_SECRET=<unique-random-secret-at-least-32-characters>

# Optional
PORT=5000
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

For production, set the backend `CLIENT_URL` to the exact Vercel frontend origin (without a trailing slash) and `NODE_ENV=production`. Set Vercel's `VITE_API_URL` to the HTTPS Render backend origin if it differs from the default; the client adds `/api/v1`. Use HTTPS for all production API traffic. The backend's single `CLIENT_URL` setting allows one frontend origin, so Vercel preview origins need to be configured separately before use.

The client restores the tab-scoped access token on reload and validates it through `/api/v1/auth/me`. The token remains a Bearer header, expires after 15 minutes, and is cleared on logout or an invalid-session response; authentication does not use cookies.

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
- `GET /api/v1/auth/me` - Get current user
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
cd server
npm test
```

The server test suite currently contains focused unit tests; API and browser end-to-end flows still need coverage.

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
- App shell and static build assets cached for instant loading
- Authenticated API responses are not cached for offline use

## Security Features

- bcrypt password hashing (cost 12)
- HTTP-only, Secure, SameSite=Strict cookies
- SameSite cookie restrictions and same-origin JSON requests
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