# AI Development Context

Read this file first, then consult [PROJECT_KNOWLEDGE.md](./PROJECT_KNOWLEDGE.md) for verified architecture, feature workflows, API/model details, known limitations, and the stabilization checklist.

## Project at a glance

Shreeva is a personal wellness and productivity application with a React client and an Express/Mongoose API backed by MongoDB. The client uses Vite, React Router, TanStack Query, and Axios. The server uses feature modules with routes, validation, controllers, services, and Mongoose models.

Frontend requests flow from a feature page through `client/src/api/index.js` and `client/src/api/axios.js` to a mounted route in `server/src/app.js`. Routes apply authentication and request validation, controllers adapt HTTP input/output, services own business rules and database work, and the central error middleware serializes failures.

## Documentation map

- `README.md`: prerequisites, environment variables, local startup, API overview, tests, and deployment notes.
- `PROJECT_KNOWLEDGE.md`: detailed architecture, feature behavior, file navigation, conventions, technical debt, and verification limits. Use only the sections relevant to the task, then verify details against source and tests.
- `PROGRESS.md` and `handoff.md`: implementation status, known incomplete work, recent verification notes, and environment-specific blockers. Treat recorded test counts and dates as historical; rerun checks when needed.
- `SMOKE_TEST.md`: browser/database workflow checklist. Use only a disposable test database; do not run it against an unverified `.env` target.
- `docs/security-and-production-audit/`: static audit findings and evidence. These are not runtime verification or proof that a finding still applies; check current code and deployment context before acting on them.
- `AboutIt.txt`: historical notes, not an authoritative description of current behavior.

## Critical conventions and business rules

- Feature APIs use the `{ success, data }` response envelope. Check the actual route/controller and helper before changing a contract.
- Daily quest templates, stored Quest documents, and completion routes use the `questKey` field; keep it aligned with the Mongoose model.
- Push reminders extend the existing generated Workbox service worker. Never add a duplicate worker, and request notification permission only from an explicit user action.
- Derive user ownership from authenticated request context. Validate ownership of referenced records, not only their IDs.
- `UserSettings.currency` is canonical; legacy `User.currency` is a compatibility fallback.
- XP is server-authoritative and idempotent. `$inc` is for numeric values; dates such as `lastActiveDate` belong in `$set`.
- Tasks are `normal` or `complex`. Normal task completion is manual; Complex task completion and progress derive only from embedded subtasks. Keep subtask writes on the task service endpoints so each array update and parent status recalculation stays atomic.
- Date-only API inputs use UTC calendar-day semantics in the relevant filters. Preserve existing stored-date formats.
- Workout splits are user-owned with at most one active split per user. Split log references are optional for backward compatibility; validate split ownership and keep new user-owned models in settings export/delete inventories.
- Active workout plans can be switched on any day. Keep the client confirmation when replacing an active plan.
- `DELETE /fitness/progress` intentionally removes only workout logs, skipped workout records, and body metrics in a transaction; it preserves training plans and earned XP.
- Use explicit React Query query functions and pass their `signal` through API helpers. The shared cache avoids focus refetches, does not automatically retry 4xx/429 errors, and applies a local cooldown from `Retry-After`.
- The non-auth API IP limiter is 300 requests per 15 minutes; auth endpoints have separate limits. Keep rate limiting enabled and preserve the `Retry-After` response behavior.
- Keep controllers focused on HTTP input, one service call, and the response. Services must not depend on `req` or `res`; use the shared async/error middleware pattern.
- Use the existing Zod validation, API helpers, React Query, and UI components before considering new abstractions or dependencies.
- Use `ConfirmModal` for destructive or irreversible client actions; do not interrupt ordinary navigation or clicks.

## Important files — modify with care

- `client/src/api/axios.js` and `client/src/api/index.js`: shared transport, in-memory Bearer auth, and feature API contracts.
- `client/src/pwa/InstallMenuItem.jsx` and `client/src/pwa/usePwaInstall.js`: native PWA install prompt and platform fallback guidance.
- `client/src/features/settings/SettingsPage.jsx` and `DailyReminderSettings.jsx`: general settings, module visibility, installation, and reminder opt-in UI.
- `client/pwa.config.js` and `client/public/push-handler.js`: generated service-worker configuration and push display/click behavior.
- `client/src/App.jsx` and `client/src/features/auth/AuthContext.jsx`: route protection and authentication lifecycle.
- `server/src/app.js`, `server/src/middleware/`, and `server/src/modules/auth/`: route mounting, request pipeline, and authentication.
- `server/src/modules/quests/`: daily quest generation and completion; `server/tests/quest-service.test.js` guards the quest schema contract.
- `server/src/modules/pushReminders/` and `server/server.js`: authenticated subscription API, MongoDB delivery claims, VAPID sender, IST scheduler, and lifecycle.
- `server/src/modules/settings/` and `server/src/modules/dashboard/`: settings defaults/currency and cross-feature aggregation.
- User-owned model schemas, indexes, export/delete inventories, and `server/src/modules/gamification/services/xpService.js`: changes can affect existing user data and connected features.
- `client/src/Components/ConfirmModal.jsx`: shared destructive-action UX.

## Before changing code

1. Always read `AI_CONTEXT.md` before starting a task.
2. Read only the relevant sections of `PROJECT_KNOWLEDGE.md`.
3. Do not rescan the entire repository unless the task requires it or the documentation is outdated.
4. Inspect the requested files and their direct dependencies; verify the implementation rather than assuming these notes are current.
5. Trace affected behavior end to end: UI → API helper → route/validation → controller → service → model/database → response → UI.
6. Follow the existing JavaScript architecture and conventions. Do not add unnecessary abstractions, classes, libraries, or dependencies.
7. Prefer small, readable changes; do not rewrite working code or modify unrelated files.
8. Preserve existing behavior and API compatibility unless explicitly asked otherwise.
9. Identify side effects before changing shared code or data models; explain important technical decisions.
10. Run the smallest relevant tests/lint/build checks, and distinguish static verification from live database/browser verification.
11. Update `PROJECT_KNOWLEDGE.md` when architecture, APIs, models, workflows, conventions, or important known issues change.
