# Shreeva Development Status

Updated: 2026-12-24

Shreeva is under active development. Feature code and passing unit tests do not imply that every workflow has been verified against a live MongoDB instance, browser, or production deployment.

## Implemented areas

- **Authentication and API:** Express/Mongoose modules, Bearer access tokens, rotating HTTP-only refresh cookies, request validation, error envelopes, and health check.
- **Activity tracking:** Client and server modules for tasks, habits, finance, food and water, fitness, sleep, smoking, journal, notes, goals, reviews, and dashboard data.
- **Goals and reflections:** Goal details support adding/completing milestones; daily and weekly review forms support submitting and updating reflections.
- **Habit schedules:** Weekly targets and selected weekday schedules are enforced server-side and configurable in the habit UI.
- **Quests and gamification:** Daily quests are generated from enabled modules and validated against the `Quest` model. Completion checks activity on the server before awarding XP. Daily quest identifiers use `questKey`.
- **XP idempotency:** Concurrent duplicate awards for one reference return the existing event instead of applying XP twice.
- **Settings:** Profile management, general preferences on the Settings page, module visibility in a dialog, and account deletion/export workflows.
- **PWA:** Workbox app-shell support, user-controlled service-worker updates, and an installation action with browser instructions when the native prompt is unavailable.
- **Push reminders (under development):** Authenticated subscription management, VAPID support, push handling in the existing worker, and a 12:30 PM Asia/Kolkata scheduler are implemented. Production VAPID configuration and live end-to-end delivery still need to be verified.
- **Body metrics:** Unit-aware tracking, progress views, editable measurements, and optional private photos through authenticated endpoints.
- **Startup and public landing:** The animated Shreeva splash runs before app initialization; `/` then shows the responsive mobile/desktop public landing page.

## Known incomplete or unverified work

- Weekly challenges are selected and returned, but are not persisted and do not have a completion workflow.
- Task recurrence is stored without task generation. Recurring finance has no complete route-backed create/manage/scheduling workflow; the existing processor is unmounted and references a nonexistent schema path.
- Day boundaries still differ across modules (UTC versus browser-local); per-user timezone consistency and historical totals/streak preservation are unresolved.
- Express proxy trust cannot be safely configured until the production topology is confirmed; deployment docs conflict between PM2/nginx and Vercel/Render.
- Account recovery needs an email provider; Terms/Privacy need owner-approved legal copy; backups and durable error monitoring need deployment/service setup.
- Push delivery depends on valid deployment VAPID secrets, a continuously running backend, MongoDB indexes, and platform/browser support. Serverless deployments need a persistent worker or external scheduler.
- Live database-backed workflows, production CORS/proxy behavior, real PWA installation, closed-browser push delivery, and next-day persistence require environment-specific verification.
- Full browser end-to-end test coverage is not yet available.

## Local development

Requirements: Node.js 20.19+, npm, and MongoDB. Account deletion and other transactions require a replica set or MongoDB Atlas.

```powershell
# Backend
cd server
npm install
# Create .env from .env.example and set MONGO_URI before starting.
npm start

# In a second terminal
cd client
npm install
npm run dev
```

The backend defaults to port `5000`; set `PORT` in `server/.env` to override it. The Vite client runs on port `5173` and proxies `/api` to the backend. `VITE_API_PROXY_TARGET` can override the development proxy destination.

For production push reminders, configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in deployment secrets. See [README.md](./README.md); never commit the private key.

## Verification

Run commands from the package directory:

```bash
# server/
npm test

# client/
npm test
npm run lint
npm run build
```

Most recently verified after the audit fixes: 81 server tests and 18 client tests passed; client lint and production build passed. The responsive landing page rendered at 360px, 768px, and 1440px with no horizontal overflow. Authenticated CRUD, historical data behavior, and live database workflows remain unverified because no disposable local MongoDB replica set is available.

## Audit work completed

The current audit and repeatable smoke checklist are in [AUDIT.md](./AUDIT.md) and [SMOKE_TEST.md](./SMOKE_TEST.md). Fixed: review submission/server validation, habit schedule enforcement, same-reference XP race handling, goal milestone creation, body metric editing, and the active responsive landing route. Each change has targeted regression coverage. Remaining environment/product-dependent findings are explicitly blocked or deferred in the audit; no production database, deployment secrets, or deploy settings were changed.

## API reference

The API base path is `/api/v1`. See [README.md](./README.md) for documented endpoints. Feature routes are mounted in `server/src/app.js`; check their route, controller, service, and model before relying on an API helper as the contract.
