# Shreeva Development Status

Updated: 2026-12-24

Shreeva is under active development. Feature code and passing unit tests do not imply that every workflow has been verified against a live MongoDB instance, browser, or production deployment.

## Implemented areas

- **Authentication and API:** Express/Mongoose modules, Bearer access tokens, rotating HTTP-only refresh cookies, request validation, error envelopes, and health check.
- **Activity tracking:** Client and server modules for tasks, habits, finance, food and water, fitness, sleep, smoking, journal, notes, goals, reviews, and dashboard data.
- **Quests and gamification:** Daily quests are generated from enabled modules and validated against the `Quest` model. Completion checks activity on the server before awarding XP. Daily quest identifiers use `questKey`.
- **Settings:** Profile management, general preferences on the Settings page, module visibility in a dialog, and account deletion/export workflows.
- **PWA:** Workbox app-shell support, user-controlled service-worker updates, and an installation action with browser instructions when the native prompt is unavailable.
- **Push reminders (under development):** Authenticated subscription management, VAPID support, push handling in the existing worker, and a 12:30 PM Asia/Kolkata scheduler are implemented. Production VAPID configuration and live end-to-end delivery still need to be verified.
- **Body metrics:** Unit-aware tracking, progress views, and optional private photos through authenticated endpoints.
- **Startup experience:** Responsive animated Shreeva splash screen.

## Known incomplete or unverified work

- Weekly challenges are selected and returned, but are not persisted and do not have a completion workflow.
- Recurring finance rules do not yet have a complete route-backed create/manage/scheduling workflow.
- Push delivery depends on valid deployment VAPID secrets, a continuously running backend, MongoDB indexes, and platform/browser support. Serverless deployments need a persistent worker or external scheduler.
- Live database-backed workflows, production CORS/proxy behavior, real PWA installation, and closed-browser push delivery require environment-specific verification.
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

Most recently verified: 71 server tests and 18 client tests passed; the client lint and production build passed. Rerun checks after changes because test totals and results can change.

## API reference

The API base path is `/api/v1`. See [README.md](./README.md) for documented endpoints. Feature routes are mounted in `server/src/app.js`; check their route, controller, service, and model before relying on an API helper as the contract.
