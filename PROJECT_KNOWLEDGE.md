# SHEEVA Project Knowledge

This document describes the code currently present in this repository. It is not a roadmap or a guarantee that every visible page or API helper is working. Where the implementation is incomplete or could not be verified, that is called out explicitly.

## 1. Overview and implementation status

SHEEVA is a personal-life tracking application: users can track tasks, habits, finances, food and water, fitness, sleep, smoking reduction, journal entries, notes, goals, reviews, quests, and XP/leaderboard progress.

The repository is a JavaScript monorepo with a React/Vite client and an Express/Mongoose API. The backend has feature modules and owns persistence, authorization, validation, and XP decisions. The client has a routed UI and feature API helpers; their successful response envelope is normalized centrally, with auth flows intentionally using Axios responses directly. A successful Vite build does not prove that database-backed pages work at runtime.

**Status distinctions used here**

- **Implemented in server:** a mounted route and associated server code exist.
- **Implemented in client:** a routed page exists; this does not imply the page is fully functional.
- **Partial/unwired:** code or a model exists but is not mounted/called, or the feature lacks a complete workflow.
- **Not verified:** requires a configured runtime, MongoDB, browser session, or production environment that was not available during this analysis.

The root [README.md](./README.md) and [PROGRESS.md](./PROGRESS.md) summarize current setup, features, known incomplete work, and verification. Use source and focused tests as the authority when implementation details change.

### Fast file navigation

Start with the listed entry point and follow only the relevant direct dependencies:

| Task | Start here |
|---|---|
| Startup, routes, auth redirects | `client/src/main.jsx` -> `client/src/App.jsx` -> `client/src/features/auth/AuthContext.jsx` |
| Startup animation / PWA launch | `client/src/App.jsx`, `client/src/Components/landing/`, `client/pwa.config.js`, `client/src/pwa/` |
| Feature UI and server data | `client/src/features/<module>/` -> `client/src/api/index.js` -> matching `server/src/modules/<module>/` |
| API transport / response parsing | `client/src/api/axios.js`, `client/src/api/response.js`, `client/src/api/index.js` |
| Server middleware / startup | `server/server.js` -> `server/src/app.js` -> `server/src/middleware/` |
| Business rules | `server/src/modules/<module>/routes/` -> `controllers/` -> `services/` -> `models/` and `validations/` |
| Tests | `client/tests/`, `client/src/**/*.test.js`, and `server/tests/` |
| Build and deployment | `client/vite.config.js`, `client/vercel.json`, `client/pwa.config.js`, `server/src/config/`, `deploy/nginx.conf` |

Do not scan every feature for a focused change. This map is a starting point, not a substitute for checking current source and worktree changes.

## 2. Technology stack and dependencies

### Client (`client/package.json`)

- React 19 and React DOM; Vite 7 and `@vitejs/plugin-react`.
- React Router 7 for browser routes and `React.lazy` page loading.
- TanStack React Query 5 for server-state queries, mutations, and cache invalidation.
- Axios for API calls and in-memory Bearer token handling.
- Tailwind CSS 4 through `@tailwindcss/vite`; shared CSS variables and global styles are in `src/index.css`.
- Framer Motion for animated UI and interactions; the startup illustration uses CSS animations.
- Recharts for lazy-loaded dashboard analytics charts.
- `vite-plugin-pwa` for a generated service worker, manifest, and static build precache.
- ESLint 9 with the React Hooks plugin.

No Redux store or generated API client is present. `StrictMode` is imported in `main.jsx` but the root is not wrapped in it.

### Server (`server/package.json`)

- Node.js ES modules, Express 5, and Mongoose 9.
- MongoDB via the single Mongoose connection in `src/config/dataBaseConnection.js`.
- Zod for request schemas in selected routes.
- bcrypt for password hashing; jsonwebtoken for access JWTs; Node crypto for development secrets and photo IDs.
- Helmet, CORS, and express-rate-limit for HTTP security/configuration.
- `node-cron` and `web-push` for scheduled Web Push delivery; VAPID values are server environment secrets.
- Node's built-in test runner (`node --test`).

No Redis client, email/SMS provider, payments service, analytics vendor, or OAuth integration is used in the code found. `REDIS_URL` is only a commented future variable in `server/.env.example`.

### External runtime dependencies

- MongoDB is required by the server.
- Push reminders require a persistent backend process and a browser/operating system with Web Push support.
- The client imports fonts from Google Fonts in CSS, so the browser makes an external font request.
- Web Push uses external browser push-service endpoints; no other external API integration was verified.

## 3. Relevant repository structure

```text
.
├── README.md
├── PROGRESS.md
├── PROJECT_KNOWLEDGE.md
├── deploy/
│   └── nginx.conf
├── client/
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── public/                 # static assets, PWA icons, push-handler.js
│   └── src/
│       ├── App.jsx             # routes, guards, lazy page imports
│       ├── main.jsx            # theme, React Query, auth and PWA providers
│       ├── api/                # Axios instance and feature API helpers
│       ├── Components/         # shared UI, Notion primitives, startup illustration
│       ├── pwa/                # service-worker updates, install UX, offline indicator
│       ├── features/
│       │   ├── auth/
│       │   ├── dashboard/
│       │   ├── finance/
│       │   ├── fitness/
│       │   ├── food/
│       │   ├── goals/
│       │   ├── habits/
│       │   ├── journal/
│       │   ├── layout/
│       │   ├── leaderboard/
│       │   ├── notes/
│       │   ├── quests/
│       │   ├── reviews/
│       │   ├── settings/
│       │   ├── sleep/
│       │   ├── smoking/
│       │   └── tasks/
│       └── index.css, App.css
└── server/
    ├── .env.example
    ├── package.json
    ├── server.js               # validates config, connects Mongo, starts HTTP
    ├── ecosystem.config.cjs    # PM2 configuration
    ├── src/
    │   ├── app.js              # middleware, health, and route mounts
    │   ├── config/             # env validation and DB connection
    │   ├── middleware/         # authentication, validation, errors
    │   ├── modules/
    │   │   ├── auth/
    │   │   ├── dashboard/
    │   │   ├── finance/
    │   │   ├── fitness/
    │   │   ├── food/
    │   │   ├── gamification/
    │       │   ├── dayPlanning/
    │   │   ├── goals/
    │   │   ├── habits/
    │   │   ├── journal/
    │   │   ├── leaderboard/
    │   │   ├── notes/
    │   │   ├── pushReminders/
    │   │   ├── quests/
    │   │   ├── reviews/
    │   │   ├── settings/
    │   │   ├── sleep/
    │   │   ├── smoking/
    │   │   ├── tasks/
    │   ├── seed/seedData.js
    │   └── utils/
    └── tests/                  # server Node test-runner tests
```

The feature folders shown above contain the actual JSX/model/controller/service/route files listed in the sections below. Client folders for analytics, calendar, gamification, onboarding, search, and work have no implementation files in the current inventory. `Components/landing/` provides the startup splash only; `/` redirects to authentication or the dashboard through existing route guards. There is no client workflow for several backend concepts such as recurring finance rules or the legacy `WorkoutPlan` model; weekly Workout Splits are a separate implemented feature.

### Feature file inventory

Client feature pages present:

| Area | Files |
|---|---|
| Shared UI | `Components/Button.jsx`, `Card.jsx`, `ConfirmModal.jsx`, `EmptyState.jsx`, `Input.jsx`, `ProgressBar.jsx`, `StatCard.jsx` |
| Startup screen | `Components/landing/{Splash,splash.css}.jsx`, `splash.css` |
| PWA | `pwa/{InstallMenuItem,IosInstallHint,OfflineBadge,UpdateToast,useOnlineStatus,usePwaInstall,usePwaUpdate}.jsx`; `public/push-handler.js` extends the generated worker |
| Auth | `features/auth/AuthContext.jsx`, `AuthPage.jsx`, `pages/{Login,Signup}.jsx` |
| Dashboard/layout | `features/dashboard/Dashboard.jsx`, `features/dashboard/DashboardAnalyticsCharts.jsx`, `features/dashboard/ChartCard.jsx`, `features/layout/DashboardLayout.jsx` |
| Feature screens | `features/{finance,fitness,food,goals,journal,leaderboard,notes,quests,reviews,settings,sleep,smoking}/<Feature>Page.jsx`; fitness also has `WorkoutSplitsView.jsx` |
| Day planning | `features/dayPlanning/ManageYourDayPage.jsx` |
| Tasks/habits | `features/tasks/TasksPage.jsx`; `features/habits/HabitsPage.jsx` |

Server feature files present (each module's files are in the named subdirectories):

| Module | Controllers, routes, services, models, validators/constants |
|---|---|
| Auth | `auth.controller.js`, `auth.routes.js`, `auth.service.js`, `user.model.js`, `auth.validator.js` |
| Dashboard | `dashboard.controller.js`, `dashboard.routes.js`, `dashboardService.js` |
| Tasks | `task.controller.js`, `task.routes.js`, `taskService.js`, `task.model.js`, `task.validator.js` |
| Day planning | `dayPlan.controller.js`, `dayPlan.routes.js`, `dayPlanService.js`, `dayPlan.model.js`, `dayPlan.validator.js` |
| Habits | `habit.controller.js`, `habit.routes.js`, `habitService.js`, `habit.model.js`, `habitLog.model.js`, `habit.validator.js`, `constants/habits.js` |
| Finance | `finance.controller.js`, `finance.routes.js`, `financeService.js`, `transaction.model.js`, `category.model.js`, `budget.model.js`, `savingsGoal.model.js`, `recurringRule.model.js` |
| Food | `food.controller.js`, `food.routes.js`, `foodService.js`, `meal.model.js` (also defines `WaterLog`) |
| Fitness | `fitness.controller.js`, `fitness.routes.js`, `fitnessService.js`, `bodyMetricPhotoService.js`, `bodyMetricPhotoUpload.js`, `exercise.model.js` (defines Exercise, UserExercise, WorkoutPlan, WorkoutSplit, WorkoutLog, BodyMetric), `fitness.validator.js` |
| Smoking | `smoking.controller.js`, `smoking.routes.js`, `smokingService.js`, `smoking.model.js` |
| Sleep | `sleep.controller.js`, `sleep.routes.js`, `sleepService.js`, `sleep.model.js` |
| Journal | `journal.controller.js`, `journal.routes.js`, `journalService.js`, `journal.model.js` |
| Notes | `note.controller.js`, `note.routes.js`, `noteService.js`, `note.model.js` |
| Goals | `goal.controller.js`, `goal.routes.js`, `goalService.js`, `goal.model.js` |
| Reviews | `review.controller.js`, `review.routes.js`, `reviewService.js`, `review.model.js` (defines daily and weekly review models) |
| Quests | `quest.controller.js`, `quest.routes.js`, `questService.js`, `quest.model.js` |
| Leaderboard | `leaderboard.controller.js`, `leaderboard.routes.js`, `leaderboardService.js` |
| Settings | `settings.controller.js`, `settings.routes.js`, `settingsService.js`, `userSettings.model.js` |
| Push reminders | `pushReminder.controller.js`, `pushReminder.routes.js`, `pushReminderService.js`, `dailyReminderScheduler.js`, `pushSubscription.model.js`, `dailyReminderDelivery.model.js` |
| Gamification | `constants/gamification.js`, `achievementService.js`, `xpService.js`, models `userAchievement.model.js`, `userXp.model.js`, `xpEvent.model.js` |

## 4. Architecture and data flow

### Client

1. `src/main.jsx` creates the shared `QueryClient` and nests `ThemeProvider`, `QueryClientProvider`, `AuthProvider`, and `App`; PWA/offline UI is mounted alongside the routes.
2. `AuthContext.jsx` restores the session with `refreshAccessSession()` (`POST /auth/refresh`). It keeps the short-lived access token in memory and exposes `login`, `signup`, `logout`, and auth retry state.
3. `index.html` paints the dumbbell startup screen before client JavaScript runs; its `#root` is a sibling outside the splash. `App.jsx` keeps React routes unmounted in `StartupGate` until auth initialization finishes and at least three seconds have elapsed, then fades and removes the static splash. If auth takes longer, the screen stays visible longer. Auth errors then reach the existing retry UI.
4. Route guards wait for auth initialization. `/login` and `/signup` are public-only; authenticated users are redirected to `/app/dashboard`. Protected `/app/*` routes require a user. Dashboard modules are lazy-loaded beneath `DashboardLayout`.
5. `/` uses `PublicRoute`; authenticated users are redirected to `/app/dashboard`, while unauthenticated users are redirected to `/login`. Unknown routes redirect to `/`. The global startup splash belongs to `StartupGate`, not a marketing landing route.
6. Feature components call helpers in `src/api/index.js`. Helpers share `api/axios.js`; feature helpers unwrap the API envelope while auth uses raw Axios responses.
7. Axios uses `withCredentials: true`, attaches the in-memory access JWT as a Bearer token, and on an eligible 401 attempts one refresh and one request retry. Auth endpoints are excluded to avoid refresh loops. A failed refresh dispatches `shreeva:unauthorized`, clearing auth state.
8. React Query owns the feature query cache and pages generally invalidate keys after mutations. Defaults use a 30-second stale window, disable window-focus refetches, do not retry 4xx/429 responses, and retry network/5xx failures once. Query functions should pass React Query's `signal` through API helpers.

Feature helpers in `src/api/index.js` return the normalized `data` payload. Auth helpers intentionally return raw Axios responses for `AuthContext`. The envelope helper rejects unsuccessful or malformed server envelopes; pages remain responsible for endpoint-specific shapes such as pagination, a single document, or `null`.

### Server

1. `server.js` loads dotenv, validates required configuration, connects to MongoDB, initializes push-reminder indexes and the IST scheduler when VAPID is configured, then starts the HTTP server.
2. `app.js` installs Helmet, CORS, health endpoint, a global limit of 300 requests per IP per 15 minutes for non-auth requests, JSON body-size limit, and unsafe-key rejection. Authentication routes are excluded from that limiter and use dedicated per-IP limits in `auth.routes.js`. Rate-limited responses include JSON error envelopes and `Retry-After`.
3. Public landing endpoints and `/api/health` are defined directly in `app.js`.
4. Feature routers are mounted under `/api/v1/<module>`. Auth, landing, and health routes include their own public/protected rules; other feature routers require `auth`.
5. Auth middleware requires and verifies `Authorization: Bearer <access-token>`; it loads the user and puts the Mongoose document on `req.user`. Refresh-cookie parsing reads the header directly; there is no cookie-parser dependency.
6. Controllers adapt request fields and response status/envelope; services implement business rules and query Mongoose models. Most services explicitly scope operations by `req.user._id`/`userId`.
7. `asyncHandler` forwards asynchronous errors. The final error handler normalizes Mongoose validation/cast/duplicate errors and hides 5xx messages from clients.

This is a feature-oriented, layered Express application, not a fully uniform clean-architecture implementation: affected write routes use Zod validators, query/path validation remains endpoint-specific, and some service functions/models are not reachable from routes.

## 5. Authentication and authorization

- Signup input is validated by Zod: full name, email, password (at least 8 characters, at least one letter and digit), valid date of birth and age 13+, city, and accepted terms.
- Passwords are hashed with bcrypt; cost is fixed at 12 in `config/env.js`. Login compares hashes and uses the same generic invalid-credentials message for missing account/wrong password.
- Signup/login create a 15-minute access JWT and a 30-day refresh JWT. The access JWT is returned in JSON and held only in client memory; it is sent in the Bearer header. The refresh JWT is only set in the `shreeva_refresh` HTTP-only cookie and is never returned to JavaScript.
- Refresh tokens are SHA-256 hashed in MongoDB, associated with a session ID, and atomically rotated by `POST /api/v1/auth/refresh`. Logout revokes the stored session and clears the cookie; it does not require an access token.
- Cookie path is `/api/v1/auth`, lifetime is 30 days, `httpOnly` is always on, `secure` is on in production, and the domain is host-only unless `AUTH_COOKIE_DOMAIN` is configured. `AUTH_COOKIE_SAME_SITE` defaults to `lax` in development and `none` in production; same-origin production deployments should explicitly use `lax`. `none` requires production/HTTPS.
- The client restores auth on startup through `refreshAccessSession()`, not `GET /auth/me`. The `/auth/me` endpoint remains available for Bearer-authenticated reads. Axios prevents infinite refresh loops by excluding auth endpoints and allowing only one retry per failed request.
- Server CORS permits configured trusted origins with credentials. `trustedClientOrigin` also protects auth mutations and refresh. Production currently proxies `/api/*` through Vercel (`client/vercel.json`) to Render, keeping browser requests same-origin; direct cross-site API deployments need appropriate `SameSite=None; Secure` settings and may encounter third-party-cookie restrictions.
- In development, missing JWT secrets are generated per process, so a server restart invalidates sessions. Production requires distinct configured access/refresh secrets of at least 32 characters.
- Client auth is in React Context. Guards wait for refresh initialization; transient verification errors show a retry action. The startup gate displays the startup animation for at least three seconds and until auth initialization completes.
- No admin/role authorization workflow is currently implemented beyond the role field/helpers present in the model.

## 6. Database models and relationships

Every user-owned collection generally stores a required `userId` reference to `User`; services use that user scope for data access. MongoDB relationships are mostly ObjectId references, not relational constraints. The database does not automatically cascade deletes; account deletion explicitly removes the known user collections.

| Module | Models / important fields | Relationships and notes |
|---|---|---|
| Auth | `User`: name, unique email, hidden password, DOB, city, role, display name, currency, units, timezone. | Password is `select: false`. |
| Tasks | `Task`: `taskType` (`normal`/`complex`), due date/time, priority/status, tags, embedded subtasks/recurrence, completion time. Subtasks have their own ID, description, due date/time, completion state, and timestamps. | Normal tasks are manually completed and do not expose subtasks. Complex tasks embed subtasks; progress is derived from completed/total and parent completion is updated atomically with each subtask change. Old records are normalized on first owner-scoped task/dashboard/quest access: records with subtasks become Complex, the rest Normal. Optional `goalId` references Goal; optional `projectId` references `Project`, but no Project model exists in this repository. |
| Habits | `Habit`: type/frequency/target, reminders, streak fields. `HabitLog`: date and notes. | HabitLog references both User and Habit; unique `(userId, habitId, date)` index. |
| Finance | `Transaction`, `Category`, `Budget`, `SavingsGoal`, `RecurringRule`. | Transaction references Category and optionally RecurringRule; Budget references Category; RecurringRule references an original Transaction. Category/budget/savings uniqueness indexes are user-scoped. |
| Food | `Meal`, `WaterLog`. | Both user-owned; meal fields include meal type/nutrition/favorite. |
| Smoking | `SmokingProfile`, `SmokingLog`, `CravingLog`. | Profile is one-per-user; logs reference User. |
| Sleep | `SleepLog`: bedtime, wake time, duration, quality, notes. | User-owned; duration is stored/calculated by service. |
| Journal / notes | `JournalEntry`; `Note`. | User-owned; journal has mood/tags/date. Notes have pin/archive/tags and a text index. |
| Goals | `Goal` with embedded `milestones`; goal category/type/status/progress and `taskIds`. | `taskIds` reference Task; milestone completion modifies embedded goal data. |
| Fitness | `Exercise`, `UserExercise`, legacy `WorkoutPlan`, `WorkoutSplit`, `WorkoutLog`, `WorkoutDayStatus`, `BodyMetric` (all defined in `exercise.model.js`). | WorkoutSplit is user-owned and embeds seven weekday entries with title/rest state and exercises; a partial unique index allows at most one active split per user. WorkoutLog may reference a split/day/title/exercise index and stores optional session ID, planned rep bounds, and a `kg`/`lbs` weight unit; older logs remain valid. WorkoutDayStatus stores full-day skips or individually skipped exercises, unique per user/local date, without creating fake exercise logs. BodyMetric photo metadata is optional and excluded from normal queries; private authenticated Cloudinary assets are accessed only through owner-scoped endpoints. |
| Reviews | `DailyReview`, `WeeklyReview`. | Unique user/date and user/weekStart indexes enforce one review per period. |
| Gamification | `UserXp`, `XpEvent`, `UserAchievement`. | UserXp is one-per-user; XP events and achievements are user-owned; XP event has unique `(userId, referenceId)`. |
| Quests | `Quest`: `questKey`, title, `xpReward`, completion, start/expiry. | User-owned; daily quest templates must use the model's `questKey` field. Weekly challenge retrieval is not persisted. |
| Push reminders | `PushSubscription`: owner, endpoint, Web Push keys; `DailyReminderDelivery`: owner, IST date, send counts/status. | Subscription endpoint and keys are excluded from normal queries. Unique indexes enforce one subscription per endpoint and one delivery claim per user per India calendar day. Account deletion removes both records. |
| Settings | `UserSettings`: enabled modules, currency, units, timezone, reminders, leaderboard visibility, XP notification preference. | User-owned. `UserSettings.currency` is canonical for settings/dashboard; legacy `User.currency` is used as the dashboard fallback and for initializing absent settings. |

Model definitions are in each module's `models/` folder, except the fitness models (combined in one file). Mongoose schema constraints are not a substitute for application-level ownership checks when adding a new reference.

## 7. API and routing overview

Base prefix is `/api/v1`. Except for auth, landing, and health, mounted API routes require authentication. Success responses normally use `{ success: true, data: ... }`; signup/login return `data.user` and `data.accessToken`, and some actions include `message`. Errors use `{ success: false, message }`, with `errors` field details for request and Mongoose validation failures; development includes a stack.

`app.js` additionally exposes `GET /api/health`. There is no public landing content API.

| Prefix | Methods and route paths (suffixes) | Request/query notes |
|---|---|---|
| `/auth` | `POST /signup`, `/login`, `/logout`, `/refresh`; `GET /me`, `/me/profile-photo`; `PUT /me/profile-photo` | Signup/login return an access JWT and set the HTTP-only refresh cookie. Refresh rotates that cookie and returns a new access JWT. Logout revokes and clears the refresh cookie. |
| `/dashboard` | `GET /`, `GET /analytics?range=7d\|30d\|90d\|1y` | Legacy daily summary and protected aggregate-only dashboard analytics. Range is validated; analytics use the authenticated user ID and saved timezone/units, and omit disabled module data. |
| `/tasks` | `GET /`, `/today`, `/overdue`, `/:id`, `/:id/subtasks`; `POST /`, `/:id/subtasks`; `PUT /:id`; `PATCH /:id/complete`, `/:id/subtasks/:subtaskId`; `DELETE /:id`, `/:id/subtasks/:subtaskId` | List filters: status, tag, view, page, limit; today accepts page/limit. `GET /:id` returns task data and derived progress for Complex Tasks; `GET /:id/subtasks` returns subtasks, progress, and parent status; subtask mutations return the refreshed parent task. Task and subtask inputs are Zod-validated. Task type is selected at creation; missing API taskType defaults to Normal for compatibility. Generic task updates cannot replace subtasks or taskType. |
| `/day-planning` | `GET/POST /templates`; `PUT/DELETE /templates/:templateId`; `POST /plans`; `GET /plans/:dateKey`; `PUT /plans/:dateKey/blocks/:blockIndex/task` | Authenticated user-owned reusable day templates and one plan per date. Assignments reference existing open Tasks; scheduling sets the task due date/time to the plan date and block start. Completing all assigned tasks awards an idempotent 20 XP bonus subject to the daily cap. |
| `/habits` | `GET /`, `/today-count`; `POST /`; `POST /:habitId/log`; `PUT /:habitId`; `DELETE /:habitId`; `DELETE /:habitId/logs/:logId` | Create/log payloads Zod-validated. |
| `/finance` | `GET/POST /transactions`; `GET /summary/monthly`; `GET/POST /categories`; `GET/POST /budgets`; `GET /budgets/:categoryId/status`; `GET/POST /savings`; `POST /savings/:goalId/add`; `GET /export/csv` | Transactions accept startDate/endDate/type/page/limit; summary accepts year/month; categories type; budgets period; export date range. |
| `/food` | `POST/GET /meals`; `GET /meals/favorites`; `PATCH /meals/:mealId/favorite`; `POST /water`; `GET /water/summary` | Meals filter by date; water body includes amount. |
| `/fitness` | `GET /exercises`, `/exercises/search`, `/splits`, `/splits/predefined`, `/workouts`, `/workouts/skipped-days`, `/metrics`, `/metrics/photos`, `/metrics/:id/photo`; `POST /exercises`, `/workouts`, `/workouts/skip`, `/workouts/skip-exercise`, `/metrics`, `/metrics/:id/photo`, `/splits`, `/splits/predefined/:predefinedId/use`; `PUT /metrics/:id`, `/metrics/:id/photo`, `/splits/:id`; `PATCH /splits/:id/active`; `DELETE /metrics/:id/photo`, `/metrics/:id`, `/splits/:id`, `/progress` | All routes are authenticated and BodyMetric operations are scoped to the owner. Metric entries can be edited without replacing their photo. Photo upload accepts one JPEG, PNG, or WebP file up to 5 MB; photo bytes are returned with private no-store headers, and metadata responses do not include storage URLs or keys. Upload is separate from measurement creation, and old entries remain valid without a photo. `GET /workouts?days=0` returns all workout logs; positive `days` values limit history to that many recent days. Full-day and individual-exercise skips are stored for today's local date without fake workout entries. `DELETE /progress` transactionally deletes the authenticated user's workout logs, skipped-day/exercise records, and body metrics; it preserves plans and earned XP and removes linked metric photos. Active plan switching is allowed on any day and the client asks for confirmation before switching. Split writes validate all seven unique weekdays, exercise names, integer set/rep values, and rep range order. Split IDs are scoped to the authenticated user. Workout logs may include session ID, split ID/day/title, weight unit, and per-set planned rep bounds; these are optional for old/manual logs. |
| `/smoking` | `POST/GET /profile`; `POST /log`, `/craving`; `GET /stats`; `PUT /profile`; `DELETE /reset` | User-specific profile/logging. |
| `/sleep` | `POST /`; `GET /history`, `/weekly-summary`, `/latest` | History accepts days. |
| `/journal` | `POST/GET /`; `GET /mood-trend`, `/tags`; `PUT/DELETE /:id` | List accepts page/limit/tag; trend accepts days. |
| `/notes` | `POST/GET /`; `PUT/DELETE /:id`; `PATCH /:id/archive`, `/pin`, `/unpin` | List accepts query/page/limit/tag/pinned. No get-by-id route. |
| `/goals` | `POST/GET /`; `GET/PUT/DELETE /:id`; `POST /:id/milestones`, `/:id/milestones/:milestoneId/complete`; `POST /:id/complete` | Milestone creation is owner-scoped and appends to existing embedded milestones so prior completion metadata is preserved. List accepts status. |
| `/reviews` | `POST/GET /daily`; `PUT /daily/:id`; `POST/GET /weekly`; `PUT /weekly/:id` | Current day/week are selected server-side. |
| `/quests` | `GET /daily`, `/weekly`; `POST /:questKey/complete` | Completion is checked against activity records by the server. |
| `/push-reminders` | Public `GET /configuration`; authenticated `GET/POST/DELETE /subscription` | Public configuration only returns the VAPID public key. Subscription data is owner-scoped; DELETE can remove one endpoint or all of that user's endpoints. |
| `/leaderboard` | `GET /`; `GET /me` | Leaderboard accepts period/page/limit; own rank accepts period. |
| `/settings` | `GET/PUT /`; `PATCH /modules/:module`; `GET /export`; `DELETE /` | Delete removes user-owned data in a Mongo transaction. |

There is no OpenAPI/Swagger specification. Read the relevant route, controller, validator, service, and model before changing a payload or response. The client helpers in `client/src/api/index.js` are not a reliable route contract for every method; mismatches are listed below.

## 8. Feature responsibilities and business logic

### Auth and user lifecycle

- Files: `auth/routes/auth.routes.js`, `controllers/auth.controller.js`, `services/auth.service.js`, `models/*`, `validations/auth.validator.js`.
- Creates and authenticates accounts, hashes passwords, issues access and refresh JWTs, stores only a hash of the refresh token, and returns a sanitized user.
- Logout revokes the refresh session and clears its HTTP-only cookie; the client clears the in-memory access token and user state.
- Keep JWT expiry, cookie configuration, response payload, Bearer header, Axios refresh logic, and middleware verification aligned.

### Tasks

- Files: `tasks/{routes,controllers,services,models,validations}`.
- Normal Tasks support due dates/times, priority/status, tags, recurring metadata, optional goal and project references. They are completed and reopened manually.
- Complex Tasks embed subtasks with independent descriptions, due dates/times, completion states, and timestamps. Their progress (`completed`, `total`, `percentage`) is derived on reads; each subtask API update atomically changes the embedded array and recalculates parent `status`/`completedAt`. Zero subtasks remain incomplete. Complex parent completion cannot be changed through task update/complete endpoints.
- Subtask routes are owner-scoped to the authenticated user and require a Complex parent. Embedded storage avoids orphan records; MongoDB single-document atomic updates prevent concurrent subtask changes from leaving stale parent completion.
- Existing tasks with an absent type are normalized on first owner-scoped task list/detail, dashboard, or quest access. Existing documents with subtasks become Complex; documents without them become Normal. The migration preserves subtask data.
- Completing a Normal task, or completing a Complex task by completing its remaining subtasks (including deleting a pending subtask when all remaining subtasks are complete), awards the task's existing 10 XP (15 for high priority) idempotently and checks achievements. Dashboard and quest task counts treat each parent as one task, never count its subtasks separately.
- “Today” includes tasks due today and tasks without `dueDate`. Task recurrence is only represented in fields; no recurring task generation service/route was found.
- Recurrence is only represented in fields; no recurring task generation service/route was found.

### Manage Your Day

- Files: `client/src/features/dayPlanning/ManageYourDayPage.jsx` and `server/src/modules/dayPlanning/{routes,controllers,services,models,validations}`.
- Users create reusable named templates (such as On day or Off day), apply one to a specific date, and assign existing open Tasks to its time blocks. Plans are per-date; automatic weekday recurrence is not implemented.
- The task record remains authoritative for title, status, subtasks, due date/time, and normal task XP. Scheduling updates the linked task's due date and due time to the chosen date and block start; moving a task to another block/date unlinks its previous plan reference.
- Normal Task completion and completion of a Complex Task's final subtask check whether all tasks assigned to that date's plan are complete. The server awards one 20 XP day-plan bonus using the existing idempotent XP reference and daily cap. The client shows progress, milestones, a task picker, and a link into Complex Task subtasks.
- Day plans and templates are included in user export and account deletion. Plan routes and task assignment are user-scoped; assignment uses a MongoDB transaction, so the configured MongoDB deployment must support transactions. Browser interaction and live database behavior require runtime verification.

### Habits

- Files: `habits/{routes,controllers,services,models,validations,constants}`.
- The client page uses the Notion table/detail layout: inline habit creation, property details, daily progress, owner-scoped delete, and in-place logging.
- Supports create/list/update/delete, daily completion log and streak display. Unique user/habit/date index prevents duplicate logs.
- Successful log awards XP, updates streak, checks the all-habits bonus and achievements. Deleting a habit removes its logs. Log dates use UTC day boundaries; omitted dates use the current UTC day.
- Weekly habit targets and selected weekday schedules are enforced server-side. The client exposes times-per-week targets and weekday selection; daily habits remain one log per day. Habit date keys still use UTC boundaries pending the cross-module timezone change in `AUDIT.md`.

### Finance

- Files: `finance/{routes,controllers,services,models}`.
- Stores income/expense transactions, user categories, budgets, savings goals; summarizes monthly totals, checks category budgets, adds savings, and exports CSV.
- Creating the first expense that day awards daily expense XP. Transaction and budget creation check that the referenced category belongs to the current user.
- Recurring-rule model and `processRecurring` service logic exist, but no mounted endpoint invokes the function and no recurring-rule create/manage route was found. The processor also queries `RecurringRule` using a transaction ID and populates an `originalTransaction` path that is not defined by the schema, so it cannot reliably create transactions as written.

### Food and water

- Files: `food/{routes,controllers,services,models}`.
- Logs meals and hydration; reads meals by day, favorites, and daily water summary; meal/water actions may award XP.
- Quest completion checks persisted meal types/water totals. Food routes include authentication.

### Fitness

- Files: `fitness/{routes,controllers,services,models}`.
- Reads/searches the exercise library, accepts custom exercises, logs workouts, detects personal records, records body metrics, and reads history.
- Body Metrics in `BodyMetricsView.jsx` has Overview, Log, and Photos views, unit-aware weight/length display, a trend chart, photo filtering, and a private photo viewer with compare and hide controls. Metrics remain canonical in kg/cm. Existing entries can edit date, weight, measurements, and notes through owner-scoped `PUT /fitness/metrics/:id`, without replacing their photo. `BodyMetricPhotoField.jsx` and `prepareBodyMetricPhoto.js` prepare JPEG/PNG/WebP (and browser-decodable HEIC) locally, resize the longest side to at most 1600px, re-encode at 0.8 quality (removing EXIF metadata), and enforce a 5 MB output limit. A photo uploads separately after its metric is saved; upload failures keep the saved metric and offer retry. Existing entries can add, replace, or remove their photo.
- Workout Splits are implemented with a backend-owned predefined catalog (Push/Pull/Legs, Upper/Lower, Full Body), user split CRUD, active split selection, and a dedicated client split view. Using a predefined split copies it into the user's `WorkoutSplit` records and sets it active. Active plans can be switched any day, with explicit client confirmation before replacing the current plan.
- Custom split writes require all seven weekdays exactly once. Each embedded exercise requires a name, at least one set, positive integer rep bounds, and `minReps <= maxReps`; rest days cannot include exercises. Update/delete/activate operations are user-scoped.
- Fitness separates workout logging, split selection/management, body metrics, and progress history into dedicated views. Without an active plan, the client directs users to Training Plans and the server rejects manual workout logs. On active training days the logger uses the browser's actual local weekday and displays every planned exercise without requiring exercise selection; users enter actual reps and weight and log each exercise separately into the same client-generated UUID session. When every planned exercise has a workout log, the workout view reports completion and hides the full-day skip action. Planned set count and rep ranges are read-only. Users can also skip an individual planned exercise or the full day; `WorkoutDayStatus` stores these statuses without creating fake exercise logs. The server verifies the local day, active split ownership, planned exercise index/name, set count, and rep range for split-linked logs and exercise skips. Rest days are not loggable as planned workouts. Session IDs are optional so older logs remain compatible. Workout history and progress summaries are shown only in the progress view, grouped by local calendar day and session ID; session summaries expose only date and workout focus until expanded for full details. Unlogged dates are displayed from the earliest workout or skipped day through today without writing placeholder records. The progress view's delete action transactionally removes workout logs, skipped-day/exercise records, and body metrics while preserving training plans and earned XP. Historical records without session IDs are grouped by date because their original session boundaries cannot be recovered. Split-linked logs also save split/day metadata, per-set planned rep bounds, and a selected `kg`/`lbs` unit. Weight defaults from `UserSettings.units`; split references are ownership-checked before log creation. Individual exercise skips use `POST /api/v1/fitness/workouts/skip-exercise`; `POST /api/v1/fitness/workouts/skip` remains the full-day skip endpoint.
- The older `WorkoutPlan` model remains a separate legacy shape without mounted CRUD routes. `WorkoutSplit` records are included in settings data export and account deletion.
- Seed code includes exercise examples and user-scoped category examples; invoke the explicit `npm run seed` command as needed. Startup does not invoke seeding.

### Smoking, sleep, journal, notes

- Smoking: user profile in reduce/quit modes, cigarette and craving logs, stats, profile update/reset; profile is one-per-user. Service may award XP for applicable daily behavior.
- Sleep: logs bedtime/wake time/quality, history, latest entry, weekly summary; log awards XP. Dashboard also reads latest sleep.
- Journal: private mood/body/tags entries, list, mood trend, tags, update/delete; writes award XP.
- Notes: user-scoped notes with search, tags, pin/archive. The Notion-style client uses All/Pinned/Archived table views and a details panel for title, body, tags, pin, and archive. The UI submits the model's required `body` field; list results are paginated objects, not raw arrays.

### Goals and reviews

- Goals: the Notion-style client uses All/Active/Paused/Achieved table views and a details panel for category, type, status, target date, progress, description, and milestone creation/completion. Milestone addition is owner-scoped and preserves existing embedded subdocument completion metadata. Goal CRUD, milestone/goal completion, linked task references; completion awards XP.
- Reviews: one daily and weekly record per period (unique indexes/upsert behavior); create/update services award XP. The client exposes daily and weekly forms and updates the current period's existing record. Server validation rejects empty reflections and ignores client-supplied `xpEarned`.

### Quests and gamification

- Gamification code is in `gamification/{constants,models,services}` and is invoked by feature services; there is no standalone gamification router.
- Server calculates XP, caps awards at 500/day, tracks level/rank/streak, and records XP events with user/reference uniqueness. XP amounts are not accepted from the client.
- Task/habit/finance/food/fitness/sleep/journal/review/goal/quest services apply XP and/or achievement side effects.
- Daily quest generation uses enabled module settings, persists up to three daily quest records with the required `questKey` field, and completion verifies underlying user activity before XP is granted. `server/tests/quest-service.test.js` guards the template/model contract.
- Weekly challenge retrieval selects a random challenge and returns it without persistence or a completion endpoint; this is a partial workflow, not a complete weekly challenge system.
- Leaderboard reads XP and user settings to show opt-in users. The user-ranking route is `/leaderboard/me`.

### Dashboard and settings

- `/app/dashboard` calls `GET /api/v1/dashboard/analytics?range=...`; the legacy `GET /api/v1/dashboard` response remains available and unchanged. Analytics aggregate task/quest status and completion, habits, transactions/categories, current savings goals, workout sessions, body metrics, XP, journal mood labels/counts, and note counts. The response never includes journal text or raw transaction/workout/note records. Every aggregation/read is scoped to the authenticated user and disabled modules are omitted.
- `Dashboard.jsx` displays Today plus the analytics sections that `DashboardAnalyticsCharts.jsx` actually renders: Money & savings, Fitness & body, Habits, Tasks & quests, and Experience. Although the API also returns journal mood and note counts, this chart component currently has no Reflection & notes section. Card headers, empty states, chart tooltips, and level/XP presentation use existing theme tokens.
- The dashboard offers 7-day, 30-day, 90-day, and 1-year ranges. It uses saved timezone boundaries for analytics and daily quests, zero-fills date series, and lazy-loads Recharts. The body-metric renderer converts length measurements to the saved unit; a weight conversion is calculated in the chart module but is not currently rendered. The current rank is shown only when the user's leaderboard visibility permits it.
- Historical savings contributions are not stored, so the API returns only current goal progress; the current chart renderer does not display those goal values. Historical pending quests cannot be reconstructed; quest history counts completions from XP events. Task status is a snapshot for tasks created in the selected range because task status history is not stored. Some other modules still use UTC or browser-local days; the dashboard's timezone behavior does not migrate or reinterpret old records.
- The legacy daily summary still uses UTC boundaries. Its currency comes from `UserSettings.currency`, falling back to legacy `User.currency` and then INR.
- Settings exposes general preferences on the page and keeps module visibility in a dialog. It exports selected user collections and deletes the account plus associated collections, including push subscriptions and delivery claims, within a transaction. Newly created settings inherit existing user currency, units, and timezone.
- Daily reminders are opt-in from Settings. The permission prompt is only requested from the button click; Workbox imports `client/public/push-handler.js` into the existing worker. Node-cron schedules 12:30 PM `Asia/Kolkata`; the unique `(userId, reminderDate)` claim prevents duplicate sends across processes. Delivery remains under development until deployment VAPID configuration and live browser delivery are verified.

#### Dashboard analytics implementation: `client/src/features/dashboard/DashboardAnalyticsCharts.jsx`

This subsection documents the chart renderer and its current data contract. It describes source code behavior; it does not claim that database-backed browser flows have been exercised.

##### End-to-end data flow

1. **Database and models.** `server/src/modules/dashboard/services/dashboardService.js` reads records using the authenticated `userId`. Chart-related sources are:
   - `Task` (`server/src/modules/tasks/models/task.model.js`): task status, creation time, completion time, due date.
   - `Quest` (`server/src/modules/quests/models/quest.model.js`, through `getTodaysQuests`): current daily quest completion status.
   - `HabitLog` (`server/src/modules/habits/models/habitLog.model.js`): habit IDs and log creation time.
   - `Transaction` and `Category` (`server/src/modules/finance/models/transaction.model.js` and `category.model.js`): transaction date/type/amount and category name/color.
   - `SavingsGoal` (`server/src/modules/finance/models/savingsGoal.model.js`): current goal name, current amount, and target amount.
   - `WorkoutLog` and `BodyMetric` (`server/src/modules/fitness/models/exercise.model.js`): completed workout dates and dated body measurements.
   - `XpEvent` and `UserXp` (`server/src/modules/gamification/models/xpEvent.model.js` and `userXp.model.js`): XP events and total XP/streak.
   - `JournalEntry` and `Note` (`server/src/modules/journal/models/journal.model.js` and `server/src/modules/notes/models/note.model.js`): mood labels/counts and note count. These values are returned by the API but are not rendered by this chart component.
   - `UserSettings` (`server/src/modules/settings/models/userSettings.model.js`): enabled modules, timezone, and units. If settings do not exist, the service falls back to the user's timezone and then `UTC`; units default to metric.
2. **Route and controller.** `server/src/app.js` mounts the dashboard router at `/api/v1/dashboard`. `server/src/modules/dashboard/routes/dashboard.routes.js` applies `auth` to both routes. `GET /analytics` calls `getDashboardAnalytics` in `server/src/modules/dashboard/controllers/dashboard.controller.js`; its strict Zod query schema (`server/src/modules/dashboard/validations/dashboard.validator.js`) accepts only `range=7d|30d|90d|1y`, defaulting to `30d`. Invalid range or extra query keys produce a 400 validation error. The controller passes `req.user._id` and the validated range to the service, then returns `{ success: true, data }`.
3. **Aggregation service.** `getDashboardAnalytics` in `server/src/modules/dashboard/services/dashboardService.js` calculates a timezone-aware date window with `getZonedDateRange` from `server/src/utils/date.js`, runs owner-scoped Mongo aggregations/queries in parallel, zero-fills time series, and returns the analytics object below. Disabled supported modules have `null` chart data and are not queried for their chart data. In this implementation, chart support covers tasks, quests, habits, finance, fitness, journal, notes, and leaderboard; it does not create food, sleep, smoking, or goal chart objects.
4. **API helper and client query.** `dashboardApi.getAnalytics(range, { signal })` in `client/src/api/index.js` requests `/dashboard/analytics` through `client/src/api/axios.js` (base URL `/api/v1`). `apiRequest`/`extractApiPayload` in `client/src/api/response.js` reject a missing or unsuccessful envelope and return only `response.data.data`.
5. **Dashboard page and chart render.** `Dashboard` in `client/src/features/dashboard/Dashboard.jsx` keeps the selected range in React state (initially `30d`), fetches with React Query key `['dashboard', 'analytics', range]`, and passes the unwrapped response as `<DashboardAnalyticsCharts data={data} />`. The chart component transforms the response for display; Recharts renders the chart primitives inside `ChartFrame`.

##### Exact `data` prop shape

The chart component consumes the following service response. `range` and `charts.xp` are expected to exist; enabled-module chart members may be `null`. The service returns extra `today` and `modules` fields because the same payload also feeds `TodaySummary`.

```js
{
  range: {
    name: '7d' | '30d' | '90d' | '1y',
    timeZone: 'Asia/Kolkata',      // saved timezone, fallback user timezone, then UTC
    bucketUnit: 'day' | 'week' | 'month',
    units: 'metric' | 'imperial'
  },
  modules: {
    tasks: Boolean, quests: Boolean, habits: Boolean, finance: Boolean,
    fitness: Boolean, journal: Boolean, notes: Boolean, leaderboard: Boolean
  },
  today: {
    tasks: { total: Number, completed: Number } | null,
    quests: { done: Number, pending: Number, total: Number } | null,
    streak: Number,
    xp: {
      total: Number, earnedToday: Number, dailyCap: Number, remainingToday: Number,
      level: {
        level: Number, rank: String, xpIntoLevel: Number,
        xpForNextLevel: Number, percent: Number
      }
    },
    leaderboardRank: Number | null
  },
  charts: {
    tasks: {
      status: [{ name: 'Done' | 'Pending', value: Number }],
      completedByPeriod: [{ key: 'YYYY-MM-DD' | 'YYYY-MM', value: Number }]
    } | null,
    quests: {
      todayStatus: [{ name: 'Done' | 'Pending', value: Number }],
      completedByPeriod: [{ key: 'YYYY-MM-DD' | 'YYYY-MM', value: Number }]
    } | null,
    habits: {
      daysWithLogs: Number, daysWithoutLogs: Number, totalDays: Number,
      dailyConsistency: [{ key: 'YYYY-MM-DD', count: Number }]
    } | null,
    finance: {
      cashFlow: [{ key: 'YYYY-MM-DD' | 'YYYY-MM', income: Number, expense: Number }],
      expensesByCategory: [{ name: String, amount: Number, color: String | null }],
      savingsGoals: [{ name: String, currentAmount: Number, targetAmount: Number }]
    } | null,
    fitness: {
      workoutsByPeriod: [{ key: 'YYYY-MM-DD' | 'YYYY-MM', value: Number }],
      bodyMetrics: [{
        key: 'YYYY-MM-DD', weight: Number | null, chest: Number | null,
        waist: Number | null, hips: Number | null, arms: Number | null, legs: Number | null
      }]
    } | null,
    xp: { earnedByPeriod: [{ key: 'YYYY-MM-DD' | 'YYYY-MM', value: Number }] },
    journal: { entryCount: Number, moods: [{ mood: String, count: Number }] } | null,
    notes: { createdCount: Number } | null
  }
}
```

`key` values are day keys for 7d/30d, Monday-based week keys for 90d, and month keys for 1y. `getZonedDateRange` uses the selected timezone to calculate the start of the first day and today's boundaries; its end is the current instant, not the end of today. The server fills missing date buckets with zeroes. A representative 7-day fixture in `server/tests/dashboard-analytics.test.js` includes `range.timeZone === 'Asia/Kolkata'`, task status `Done: 3` and `Pending: 3`, one `Food` expense-category slice, seven daily cash-flow buckets, and daily body metrics.

##### Server-side aggregation and meaning

- **Tasks:** `buildTaskPipeline` filters by `userId`. Today's summary counts parent tasks due in today's zoned interval plus tasks without a due date; embedded subtasks are never counted as separate tasks. The status facet counts tasks created in the selected range by their *current* parent `status`; `summarizeTaskStatus` combines `todo` and `in_progress` into `Pending`. Completion series count `done` parent tasks by `completedAt`. Since status history is not stored, the donut is not a historical status snapshot.
- **Quests:** the current quest status comes from `getTodaysQuests(userId, activeQuestModules, timeZone)` and is split by its `completed` flag. The historical completion series counts `XpEvent` records whose action is `COMPLETE_DAILY_QUEST`; historical pending quests cannot be reconstructed from these events.
- **Habits:** `HabitLog` records in the range are grouped by zoned `createdAt` day and `habitId`. `summarizeHabitDays` counts distinct habit IDs per day and supplies every calendar day with `count: 0` when there were no logs. This grouping uses log creation time, not the model's `date` field.
- **Finance:** transactions in range are grouped by zoned transaction `date` into income and expense totals. Expense categories are resolved with an owner-constrained lookup to `Category`. If there are at most six categories, all are returned; with more than six, the first five (already sorted by amount descending) remain and the rest are summed into `Other`. Savings goals are queried as current values only; there is no contribution history in this chart response.
- **Fitness:** completed `session` workout records are dated by `startedAt`; legacy non-session records use `workoutDate`. The aggregation deduplicates session records by `sessionId` and legacy records by local workout date, then counts by zoned day. Body metrics are averaged per zoned date (`$avg` for weight/chest/waist/hips/arms/legs). Missing averages become `null` in the returned rows.
- **XP:** `XpEvent` amounts are summed per zoned date for the selected range and zero-filled. XP earned today uses today's zoned interval. Total XP and streak come from `UserXp`; the service calculates level progress and rank.
- **Journal and notes:** journal entries are counted and mood labels are grouped for the range; notes are counted by `createdAt`. Their text/body is not returned in analytics. The chart component currently does not display either dataset.

##### Components and helpers in `DashboardAnalyticsCharts.jsx`

The module is lazy-loaded by `Dashboard.jsx`; its internal chart helpers are file-local and are not exported for use elsewhere. `DashboardAnalyticsCharts` has one prop, `data`, and no local state. It reads the system reduced-motion preference with Framer Motion's `useReducedMotion()`.

| Component/function | Inputs and behavior |
|---|---|
| `formatNumber` | Converts a value with `Number(value) || 0`, then formats with `Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })`. It is used in non-currency chart tooltips. |
| `ChartTooltip` | Recharts custom tooltip props (`active`, `payload`, `label`) plus `bucketUnit`, optional `currency`, and optional `unit`. Returns `null` unless active with payload. It formats a date label when present; each payload value is formatted as INR if `currency`, otherwise as a rounded locale number followed by `unit`. |
| `ChartFrame` | Takes `children` and an accessible `label`; provides a `role="group"` wrapper and a full-size `ResponsiveContainer`. |
| `DonutChart` | Takes `data` (`{ name, value, color? }[]`), `label`, `bucketUnit`, optional `currency`/`unit`, and `reduceMotion`. Renders a doughnut (`Pie` with inner radius 58%, outer radius 82%, 2° padding), cells, tooltip, and bottom legend. Uses a provided color or cycles through six theme colors. |
| `ActivityBars` | Takes keyed rows, `bucketUnit`, optional `dataKey` (default `value`), `name` (default `Completed`), `unit` (default `items`), and `reduceMotion`. Renders one rounded-top `Bar`, date X axis, integer Y axis, grid, tooltip, and legend. |
| `MeasurementTrendChart` | Takes metric rows, `bucketUnit`, display `unit`, and `reduceMotion`. Adds a line only for each of chest/waist/hips/arms/legs that has at least one finite numeric value in the input; the lines use the first five theme colors. |
| `HabitHeatmap` | Takes `{ key, count }[]`. Calls `getHabitHeatmapCells`, computes maximum count (at least 1), creates one grid column per seven cells, and sets intensity to `ceil(count / maxCount * 4)` (padding cells use 0). Each real day has a native title and accessible label with its date and count. |
| `SavingsProgress` | Takes goals with name/current/target amounts and would render progress rows; progress is `min(100, currentAmount / targetAmount * 100)` when target is positive, otherwise 0. **Currently unused**: the function is declared but never rendered. |
| `MetricCountCard` | Takes title/count/label/navigation/takeaway and wraps a count in `ChartCard`. **Currently unused**. |
| `AnalyticsSection` | Takes title, optional subtitle/className, and children; renders a labeled section and a responsive grid. |
| `DashboardAnalyticsCharts` | Takes the complete analytics response. Derives chart series/totals and conditionally renders module sections and cards as described below. |

`CashFlowChart` and `TrendChart` exist only in commented-out source; they are not components at runtime. `chartColors` is an ordered list of six CSS theme variables: accent, success, warning, info, danger, muted. `numberFormatter` is created once at module scope.

##### Chart library, data transforms, and formatting

- **Recharts used at runtime:** `ResponsiveContainer`, `PieChart`/`Pie`/`Cell`, `BarChart`/`Bar`, `LineChart`/`Line`, `AreaChart`/`Area`, `CartesianGrid`, `XAxis`, `YAxis`, `Tooltip`, and `Legend`. `Pie` consumes `{ name, value, color? }`; bars and areas consume `{ key, value }`; the measurement line chart consumes `{ key, chest?, waist?, hips?, arms?, legs? }`. Tick and tooltip labels use `formatPeriodLabel`. Grid/axis colors use CSS variables. All Recharts animations receive `isAnimationActive={!reduceMotion}`: a reduced-motion preference disables animation; otherwise it is enabled. `HabitHeatmap` and progress/card layouts are ordinary DOM/CSS, not Recharts.
- **Tooltip number/currency:** `formatCurrency` from `client/src/utils/formatCurrency.js` coerces with `Number(amount) || 0` and formats with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`. The expense-category tooltip uses this INR formatter. Other chart tooltips round to zero fractional digits using the browser's default locale and append the supplied unit (`workouts`, `tasks`, `quests`, `days`, or `XP`).
- **Currency limitation:** the expense chart labels itself INR and its tooltip is hard-coded to INR; `DashboardAnalyticsCharts` does not read a currency preference or convert transaction amounts. This behavior is separate from the legacy daily summary currency handling.
- **Date labels:** `formatPeriodLabel(key, bucketUnit)` in `client/src/features/dashboard/dashboardAnalytics.js` turns a month key into its first day, parses at UTC noon, and formats the month abbreviation plus either day number or 2-digit year in UTC. If parsing fails it returns the original key.
- **Series sums / empty detection:** `sumValues(rows, field='value')` adds `Number(row[field]) || 0`; `hasPositiveValue(rows, field='value')` checks whether any numeric field is greater than zero. They treat missing/nonnumeric field values as zero/false, but expect each row itself to be an object.
- **Measurement conversion:** the component treats `range.units === 'imperial'` as imperial; every other value selects metric. `displayBodyWeight` returns `round1(kg * 2.20462)` for imperial, or `round1(kg)` for metric. `displayBodyMeasurement` returns `round1(cm / 2.54)` for imperial, or `round1(cm)` for metric. Both helpers return `null` unless the input is a finite number. Units shown are `lb`/`kg` and `in`/`cm`. The `BodyMetric` schema stores numeric values without a unit field, but `BodyMetricsView.jsx` converts imperial form values into stored metric values (`toStoredWeight`/`toStoredMeasurement`) and converts them back for display; the chart follows that same stored-kg/cm convention.
- **Weight plausibility review:** `getPlausibleBodyWeightRows` converts each row's weight with `Number`, places finite values from 30 through 300 (inclusive) in `valid`, and places other finite values in `outliers`; nonnumeric values are skipped. The component then converts both collections to display units. **Neither `bodyWeight` nor `bodyWeightOutliers` is rendered in the current JSX**, so this file does not show weight trends or an outlier warning.
- **Dominant expense category:** `getDominantLabel(items, 'name', 'amount')` returns the name with greatest numeric amount, or `null` for an empty list. The chart card uses it for the largest-category takeaway.
- **Heatmap alignment:** `getHabitHeatmapCells(days)` prepends blank, aria-hidden padding cells equal to the UTC weekday index of the first day (`Sunday = 0`), followed by the original days marked as real cells.
- `displayBodyMeasurement`, `displayBodyWeight`, `formatPeriodLabel`, `getDominantLabel`, `getHabitHeatmapCells`, `getPlausibleBodyWeightRows`, `hasPositiveValue`, and `sumValues` are imported from `dashboardAnalytics.js`. Their focused tests are in `client/tests/dashboardAnalytics.test.js`; these helpers are not used by other source files at present.

##### `ChartCard` behavior and chart visibility

`ChartCard` in `client/src/features/dashboard/ChartCard.jsx` is used by this analytics component only. Props are `title`, `unit`, `takeaway`, boolean-like `empty`, optional `emptyMessage`/`emptyDescription`, `actionLabel`, `actionTo`, `className`, and chart `children`. It always shows the card, title, and unit. When `empty` is truthy it replaces children with an icon, default message (“There is no data in this period yet.”), default description (“Add a first entry to start seeing progress here.”), and a React Router `Link` only when both `actionTo` and `actionLabel` are truthy. Icon selection is based on lowercased title substrings (finance, fitness, habit, task/quest, XP, journal/mood; otherwise note). When non-empty, it shows children and shows `takeaway` if truthy. It has no internal loading/error handling.

| Section/card | Visibility condition | Empty condition and action |
|---|---|---|
| Money & savings → Expenses by category | `charts.finance` is truthy (the service returns `null` when finance is disabled). | `categories.length === 0`; link to `/app/finance` (“Add an expense”). Non-empty takeaway names the largest category. |
| Fitness & body → Workouts completed | `charts.fitness` is truthy. | No positive workout value; link to `/app/fitness` (“Log a workout”). Bars use `workoutsByPeriod`. |
| Fitness & body → Body measurements | `charts.fitness` is truthy. | No row has at least one finite converted chest/waist/hips/arms/legs value; link to `/app/fitness` (“Record measurements”). Weight is not plotted here. |
| Habits → Habit consistency | `charts.habits` is truthy. | `daysWithLogs` is falsy; link to `/app/habits` (“Log a habit”). Donut compares days with logs to days without logs. |
| Habits → Daily habit activity | `charts.habits` is truthy. | Same `daysWithLogs` check; link to `/app/habits` (“Log a habit”). Heatmap takeaway counts days where `count > 0`. |
| Tasks & quests → Task status | The section appears if either tasks or quests is truthy; task card appears only if `charts.tasks` is truthy. | Sum of status values is zero; link to `/app/tasks` (“Create a task”). |
| Tasks & quests → Today’s quests | Same section condition; quest card appears only if `charts.quests` is truthy. | Sum of today's status values is zero; link to `/app/quests` (“View quests”). |
| Experience → XP earned | Always rendered because service always returns `charts.xp`. | No positive `earnedByPeriod` value; link to `/app/quests` (“View quests”). |

The finance heading says “Money & savings”, but the rendered card is only Expenses by category. `cashFlow`, computed `income`/`expenses`, `savingsGoals`, and the `SavingsProgress` helper are not rendered. Likewise task/quest `completedByPeriod`, computed `completedTasks`/`completedQuests`, quest historical series, journal `moods`/entry count, notes count, and prepared body-weight series/outliers are not shown by this component. These are response data or local calculations, not visible charts.

`ChartCard` uses `Link` from `react-router-dom` for client-side navigation and the shared `Card` from `client/src/Components/Card.jsx` for its shell. These actions have no chart click-to-filter/drilldown handlers. Recharts exposes its built-in tooltip/legend interactions. Heatmap cells expose title/ARIA labels, but no click action. The component's module-local chart primitives are not reused elsewhere. `ChartCard` itself is not used outside `DashboardAnalyticsCharts.jsx` in the current client source; `BodyMetricsView.jsx` has a separate `MetricTrendChart`, not this component.

##### Loading, error, success, and malformed data behavior

- **Loading:** handled by `Dashboard.jsx`, not by the chart module. While the analytics query is pending, the page shows a summary skeleton and `AnalyticsSkeleton`; the lazy import also uses `AnalyticsSkeleton` as its `Suspense` fallback.
- **Error:** handled by `Dashboard.jsx`. A query error or missing `data` displays `getApiErrorMessage(...)` and a Retry button that calls `refetch()`. The chart component has no error boundary, retry, or error state. A separate active-workout query has its own “checking” and retry/error card, unrelated to chart rendering.
- **Success:** once analytics data exists, `Dashboard` renders `TodaySummary` and then the chart component. There is no separate success banner.
- **Empty module/series:** disabled module chart sections are omitted because their `charts.<module>` value is `null`. Enabled modules with empty/zero series still show their section and `ChartCard` empty state. The XP section always exists and can be empty.
- **Missing/null values:** service code normalizes aggregate results to empty arrays/zero values and body metric fields to `null`; client expressions also default several optional arrays (for example `charts.finance?.expensesByCategory || []`, `charts.fitness?.bodyMetrics || []`). Body measurement conversion rejects null/non-finite values, and measurement lines omit keys without finite values. Tooltip returns nothing without active payload. Number helpers display nonnumeric values as zero when passed to formatting/summing.
- **Contract assumptions:** there is no runtime schema validation in `DashboardAnalyticsCharts`. It directly destructures `data.charts` and `data.range`, and assumes required nested structures such as `charts.xp.earnedByPeriod`, `charts.tasks.status`, `charts.quests.todayStatus`, and `charts.habits.dailyConsistency` have their service-defined arrays. Missing `data`, `range`, `charts.xp`, or malformed nested arrays can throw; optional chaining on some module reads does not make the entire prop optional. The documented API/controller/service path is what guarantees this contract.

##### Example: response row to displayed output

Given a finance category response row `{ name: 'Food', amount: 100, color: '#123456' }`, the renderer maps it to `{ name: 'Food', value: 100, color: '#123456' }` for `Pie`/`Cell`; the hover value is formatted as INR. A category list whose largest `amount` is `100` gets the takeaway “Food is your largest spending category.” Given a body-metric row `{ key: '2026-12-24', weight: 72, waist: 80, chest: null, hips: null, arms: null, legs: null }` and metric units, waist remains `80`, the other absent measurements become `null`, and only a Waist line is included. With imperial units, the displayed waist is `31.5 in`. The `72 kg` weight conversion is calculated as `158.7 lb` but the current dashboard JSX does not render that converted weight series.
- PWA installation uses the browser-native prompt when `beforeinstallprompt` is available. Settings otherwise reveals platform install instructions and reports an installed standalone app.
- Account deletion depends on MongoDB transaction support (replica set or Atlas). The stored timezone is not currently used to compute per-user day boundaries.

## 9. Cross-module dependencies and side effects

- Tasks depend on Goals for `goalId` validation and on gamification for completion XP/achievements.
- Habits depend on HabitLog, XP, and achievements; quests read Habit/HabitLog.
- Finance depends on Category, Budget, SavingsGoal, RecurringRule, XP, and (for savings achievements) gamification.
- Food, fitness, sleep, journal, and tasks are queried by daily quests and dashboard aggregation.
- Fitness workout logs may reference a user-owned WorkoutSplit; fitness logging continues to award XP/PR effects through the existing gamification service.
- Goals can reference Task and awards gamification rewards on milestone/goal completion.
- Quests read user settings and activity records across several modules, then write XP and achievements.
- Leaderboard depends on UserSettings visibility and UserXp/XP events/user display information.
- Settings export/delete has a hard-coded inventory of user models. Adding a user-owned model requires considering both export and deletion inventories; WorkoutDayStatus is included with the fitness records.
- PushSubscription and DailyReminderDelivery are intentionally deleted on account removal and are not included in user data exports.
- User-scoped records and cross-module references must be checked for ownership; a valid ObjectId is not proof that the referenced record belongs to the caller.

## 10. Environment and configuration

Only variable names are listed here; no local `.env` values were read or documented.

### Server variables

- `PORT`
- `NODE_ENV`
- `CLIENT_URL`
- `CLIENT_URLS` (additional trusted client origins)
- `MONGO_URI` (required; `MONGO_DB_URL` is a compatibility alias)
- `JWT_ACCESS_SECRET` (required in production; development can generate an ephemeral value)
- `JWT_REFRESH_SECRET` (required and distinct in production; development can generate an ephemeral value)
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (must be configured together; required in production; never commit the private key)
- `AUTH_COOKIE_SAME_SITE` (`lax`, `strict`, or `none`; production defaults to `none`, configure `lax` for the same-origin Vercel proxy)
- `AUTH_COOKIE_DOMAIN` (optional; leave unset for a host-only cookie)
- `BCRYPT_COST` appears in the example, but application code fixes bcrypt cost at 12 rather than reading the variable.
- `REDIS_URL` is commented as future-only and not used.

`JWT_ACCESS_EXPIRY` is an exported constant, not an environment variable; token generation reads it from `config/env.js`.

### Client variables

- API requests use same-origin `/api/v1`; `client/src/api/axios.js` currently sets this base URL directly.
- `VITE_API_PROXY_TARGET`: Vite dev-server proxy target override.

Vite loads the server `.env` for `PORT` and proxies `/api` to that target. Production Vercel rewrites `/api/*` to Render and all other routes to the SPA. The PWA manifest is generated in `client/pwa.config.js`; its `start_url` is `/`, and the startup gate runs before route content.

## 11. Coding patterns and conventions

- JavaScript ES modules (`import`/`export`); client JSX is `.jsx`, server files `.js`.
- Client routes/features use React function components; API access is centralized in `src/api/index.js` and shared Axios configuration in `src/api/axios.js`.
- Backend module convention is `routes -> controllers -> services -> models`, with optional `validations/` and `constants/`.
- Most API controllers return `{ success, data }`; create handlers generally use HTTP 201 and reads/updates use 200.
- Use `asyncHandler` for async controllers and `ApiError` for expected API failures. Keep error serialization behavior in mind.
- Use Zod `validate(schema)` for request bodies on the stabilized write routes; query/path validation remains endpoint-specific and should be checked when changing those inputs.
- User-owned service queries should always scope by `userId`, and update payloads should not overwrite `userId`; `withoutUserId()` exists for this.
- Use React Query query keys and invalidate affected keys after mutations. Feature helpers return normalized `data`; do not unwrap a second time. AuthContext intentionally uses raw Axios responses.
- Use `queryFn: ({ signal }) => apiHelper(explicitArgs, { signal })`; never pass an argument-taking API helper directly as `queryFn`. Shared QueryClient defaults avoid stale focus refetches and automatic retry of 429/client errors.
- Shared UI styles use Tailwind utility classes and CSS custom properties from `index.css`; shared components live in capitalized `Components/`.
- No TypeScript, repository-wide formatter, API schema generation, or migration framework was found.

## 12. Known issues and technical debt

The following reflects the repository after the stabilization pass. Severity is based on observed impact. “Confirmed” means directly supported by source/tests; “potential” means a risk requiring runtime/context verification. Fix status and verification details are tracked in section 16.

### Critical

- None confirmed.

### High

- **Potential — day calculations are not user-timezone-aware.** UTC boundaries and date-only range handling are consistent in the modified services, but `UserSettings.timezone` is not used for per-user day boundaries. Existing records created under server-local boundaries may be interpreted differently at day edges; no stored-date migration was performed.
- **Not runtime-verified — database-backed flows.** Unit tests cover key ownership, validation, envelope, and settings-default behavior. MongoDB-backed API integration, authenticated browser flows, deployment CORS/proxy behavior, and account deletion transactions were unavailable for verification.

### Medium

1. **Verified fix — concurrent duplicate XP references.** `recordXp` now re-reads the event after a duplicate-key race and returns the idempotent result without applying XP twice; `server/tests/xp-update.test.js` covers concurrent same-reference requests. Concurrent distinct-reference awards can still race against the daily cap and need separate integration coverage.
2. **Potential — SameSite/CORS are the only visible CSRF mitigations.** No explicit CSRF token or custom-header verification is present. Review actual deployment origins and browser behavior before making auth-cookie changes; this is not by itself proof of an exploitable vulnerability.
3. **Potential — validations are not a substitute for runtime/database checks.** Relevant write routes now validate request bodies, with selected reference ownership checks. Query/path parameters and database-dependent uniqueness/transaction behavior still need endpoint-specific review and integration testing.
4. **Potential — rate-limit counters are in-memory and IP-based.** Users sharing a public IP share a bucket, while separate server processes do not share counters. Production proxy trust and multi-instance storage need deployment-specific review.

### Low

1. **Confirmed — some feature workflows are partial/unwired.** Recurring finance processing has no route-backed create/manage workflow and its processor looks up/populates fields inconsistent with the `RecurringRule` schema; `WorkoutPlan` has no mounted plan workflow; weekly challenge retrieval is random, unpersisted, and has no completion workflow. These require product decisions and were not expanded in the stabilization pass.
2. **Not runtime-verified — daily push delivery.** The opt-in UI, sender, and IST scheduler are implemented, but actual production delivery depends on VAPID secrets, persistent server uptime, MongoDB, and platform support.
3. **Potential — overlapping preference fields remain for compatibility.** `User.currency` remains as a legacy fallback; `UserSettings.currency` is authoritative when settings exist. A migration or removal of legacy fields was intentionally not performed.

## 13. Important files and responsibilities

### Client

- `client/src/main.jsx`: app provider setup.
- `client/src/App.jsx`: URL map, authentication guards, lazy-loaded modules, global startup gate.
- `client/src/Components/landing/Splash.jsx` and `splash.css`: dumbbell/note startup screen and CSS animation.
- `client/src/Components/Input.jsx`: shared labeled input; supports native input controls and select controls with children.
- `client/src/Components/ConfirmModal.jsx`: shared confirmation dialog for destructive actions; supports Escape/outside-click dismissal and pending state.
- `client/src/features/auth/AuthContext.jsx`: startup refresh, login/signup/logout state, and auth retry state.
- `client/src/api/axios.js`: same-origin API base URL, in-memory Bearer token, cookie refresh request, one-time 401 retry, unauthorized event, and `Retry-After` cooldown handling.
- `client/src/api/index.js`: feature HTTP helper map; check each helper against server routes.
- `client/src/pwa/InstallMenuItem.jsx` and `usePwaInstall.js`: native PWA install prompt, installed-state detection, and fallback instructions.
- `client/src/features/settings/SettingsPage.jsx` and `DailyReminderSettings.jsx`: general preferences, module dialog, PWA install control, and push-reminder opt-in.
- `client/pwa.config.js` and `client/public/push-handler.js`: generated worker configuration and push-notification display/click handling.
- `client/src/features/layout/DashboardLayout.jsx`: shared navigation and shell.
- `client/src/features/dashboard/Dashboard.jsx`: dashboard aggregation consumer.
- `client/vite.config.js`, `client/pwa.config.js`, and `client/vercel.json`: dev proxy/build plugins, PWA manifest/caching, and production API/SPA rewrites.
- `client/src/index.css`: design tokens/global typography.

### Server

- `server/server.js`: process startup, environment validation, Mongo connection, HTTP server.
- `server/src/app.js`: middleware ordering, route mounting, landing endpoints, API 404.
- `server/src/config/env.js`: env names/defaults/validation and development JWT secret generation.
- `server/src/config/dataBaseConnection.js`: Mongoose connection.
- `server/src/middleware/auth.middleware.js`: JWT auth and role helper.
- `server/src/middleware/validate.middleware.js`: Zod validation adapter.
- `server/src/middleware/errorHandler.js`: API/Mongoose error conversion.
- `server/src/modules/auth/services/auth.service.js`: credentials and access-token issuance.
- `server/src/modules/gamification/services/xpService.js`: XP idempotency, cap, levels, streak helpers.
- `server/src/modules/quests/services/questService.js`: daily quest generation and activity-checked completion; keep template keys aligned with `Quest.questKey`.
- `server/src/modules/pushReminders/`: authenticated subscription API, private subscription storage, per-day delivery claims, VAPID sender, and scheduler.
- `server/src/modules/settings/controllers/settings.controller.js`: maps authenticated HTTP requests to settings services and returns standard response envelopes.
- `server/src/modules/settings/services/settingsService.js`: settings defaults, data export, transactional deletion.
- `server/src/modules/dashboard/services/dashboardService.js`: cross-module summary.
- `server/src/seed/seedData.js` and `server/seed.js`: idempotent seed helper and explicit CLI entry point; never invoked automatically at startup.
- `server/tests/`: current test coverage, including the XP update operator regression test.
- `deploy/nginx.conf`: example static/API proxy configuration; TLS certificate directives are placeholders/commented.
- `server/ecosystem.config.cjs`: PM2 process configuration.

## 14. Safe development guidance

1. Before changing a feature, trace its route -> controller -> service -> model, then inspect the corresponding client helper and page. Do not treat the helper as proof of the route contract.
2. Preserve response-envelope shape or update every direct consumer deliberately. Feature helpers return normalized payloads; auth and landing helpers have their own documented response handling.
3. Keep user-owned reads, writes, references, exports, and deletes scoped to the authenticated user. Check ownership of referenced Goal/Category/Task/exercise IDs, not just their existence.
4. When adding a user-owned model, update settings export and account-delete inventories, tests, and any dependent dashboard/quest/gamification logic.
5. Changes to XP references, amount, or timing affect the 500/day cap, idempotency, levels, achievements, quests, dashboard, and leaderboard. Keep XP server-authoritative.
6. Changes to date/time behavior can affect habits, tasks, finance summaries, sleep, reviews, quests, streaks, and XP caps. Write tests around date boundaries and intended timezone.
7. Changes to access-token response fields, expiry, Bearer headers, or JWT verification must be coordinated across auth controllers, middleware, Axios, and the auth context.
8. MongoDB schema/index changes need compatibility with existing user data; no migration system was found. Transactions require replica-set-capable MongoDB.
9. Keep private user data (journal, smoking, and finance records) out of public/leaderboard payloads.
10. Run commands from their package directory: `npm test` in `server`; `npm run lint` and `npm run build` in `client`. There is no root `package.json`.
11. Do not add a dependency for functionality already supported by existing React, React Query, Axios, Express, Mongoose, or Zod patterns without a concrete need.

## 15. Verification and limits of this analysis

Current automated baseline checked during the latest feature work:

- `client`: `npm test` — 54 tests passed; `npm run lint` and `npm run build` passed. The build reports the existing large-chunk warning.
- `server`: `npm test` — 108 tests passed, including fitness workout-session tests.
- The root has no `package.json`; run npm scripts from `client/` or `server/`.

These are static/unit-test checks. MongoDB-backed runtime behavior, production cookie/CORS deployment, account deletion transactions, real PWA installation, and live/closed-browser push delivery were not verified. No local `.env` values or secrets were copied into this document. Test counts can change as coverage evolves; rerun package tests when needed.

## 16. Stabilization checklist

Status values: Pending, In Progress, Fixed, Verified, Blocked. “Verified” means the targeted automated checks passed; it does not imply a live MongoDB/browser integration test unless explicitly stated.
This checklist records an earlier stabilization pass; use the current baseline in section 15 rather than historical test counts below.

| Issue | Status | Confirmed root cause / scope |
|---|---|---|
| Vite development proxy | Verified | Reads `PORT` from `server/.env`, defaults to 5000, allows `VITE_API_PROXY_TARGET`; lint/build passed, but live proxy connectivity was not tested. |
| Client API response integration | Verified | Feature API helpers normalize `{ success: true, data }`; API-envelope tests pass and frontend lint/build pass. Auth uses Axios directly by design. |
| Settings endpoint controller wiring | Verified | HTTP handlers now pass `req.user._id`, request data, and module path to the service layer and send the standard envelope; focused controller regression test passes. |
| Shared Input select rendering | Verified | The shared control now renders the requested native element and only supplies children to non-void elements; client lint/build pass. |
| Frontend/server endpoint agreement | Verified | Corrected known used path/method mismatches, removed the unsupported note-ID helper, and added the owner-scoped goal milestone route used by the client. Static checks pass; no live API test. |
| Notes create/read contract | Verified | UI submits/displays `body`; consumes paginated response shapes; request validation and envelope tests pass. No MongoDB create/read integration test. |
| Currency consistency | Verified | Existing settings currency is authoritative; new settings inherit legacy user preferences; dashboard uses settings, then legacy currency, then INR. Service-level tests pass; no live dashboard/API integration. |
| Request validation/error details | Verified | Added body schemas to affected write routes and serialized field details; targeted validation/error tests pass. Database-level behavior is untested. |
| Cross-user reference ownership | Verified | Task updates validate goal ownership; Goal create/update validate linked-task ownership; targeted tests pass. |
| Date semantics | Verified | Modified daily boundaries/date filters use UTC, invalid date-only filters reject, and a task is not overdue on its due date. UTC tests pass; per-user timezone support and historical-data migration remain unresolved. |
| Confirmed unused code | Verified | Removed unmounted component/user modules, unreferenced client task/habit components, the unused landing mock fallback, and the unused role middleware helper; active API route contracts were retained. |
| Seed workflow | Fixed | Added explicit `npm run seed`; exercise/category upserts are insert-only/idempotent; category seeding requires an existing user ID. Not exercised against MongoDB. |
| Partial features | Blocked | Recurring finance, legacy `WorkoutPlan` routes, and persisted/completable weekly challenges need separate product scope; user workout splits now have their own implemented API and UI workflow. |
| XP date update | Verified | `$inc` now contains numeric `totalXp` only; `lastActiveDate` is written with `$set`. Focused regression test passes; repository search found no other production `$inc` usage. |
| Daily quest generation schema | Verified | Templates used `key` while the Mongoose model requires `questKey`, causing `insertMany` validation failures. Templates now use `questKey`; a model-validation regression test and full server suite pass. |
| Daily push reminders | Implemented; under development | Existing Workbox worker handles pushes; opt-in is user-initiated; VAPID sender and 12:30 PM IST scheduler use unique daily delivery claims. Unit/route tests pass; live delivery and production configuration remain unverified. |
| API 429/query amplification | Verified | Dashboard passed React Query context into `tasksApi.getToday`, producing serialized `client`, `queryKey`, and `signal` query params. Query functions now explicitly pass arguments/signals; stale/refocus requests and automatic 429 retries are reduced; client cooldown honors `Retry-After`; global IP limit is 300/15m and excludes separately limited auth routes. HTTP smoke tests verified both limiter tiers and JSON/Retry-After responses. |
| Smoking controller error handling | Verified | Replaced per-handler `try/catch` blocks with the shared async wrapper and standard response envelope. |
| Destructive-action confirmations | Verified | Shared `ConfirmModal` is used for task, habit, note, and journal deletion; smoking-progress reset; account deletion; and logout. |
| Client loading/error states | Verified | Added explicit query-state handling for affected feature screens and per-budget status, including retry and no-data/error distinctions. |
| Regression coverage | Verified | At the time of the stabilization pass, server/client tests and frontend lint/build passed. Current test counts are in section 15. MongoDB-backed split CRUD/logging and authenticated browser flows were not exercised. |

## 17. Current feature notes

- The startup flow shows the animated Shreeva splash until auth initialization finishes and at least three seconds elapse. After the gate, `/` routes authenticated users to `/app/dashboard` and unauthenticated users to `/login`; no public marketing landing page remains.
- The PWA manifest starts at `/`. The startup gate is global in `App.jsx`, so it runs on direct PWA launches and other routes.
- Settings keeps general preferences visible on the page and module visibility in a dialog. Its app-install action uses a native prompt when available and browser instructions otherwise.
- The Daily Quests failure caused by the template `key`/model `questKey` mismatch has a regression test. The complete backend test suite passed after the fix.
- Push reminders are explicitly marked under development in Settings. Production VAPID values and live scheduled delivery must be verified before describing them as production-ready.
- Fitness progression reads the existing authenticated, unbounded (`days=0`) session and legacy workout histories. It uses completed workout sets, supports ID matching with legacy name fallback, and keeps feature/weight-step preferences in user-scoped browser storage; suggestions can use cached React Query history offline.
