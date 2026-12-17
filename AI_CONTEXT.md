# AI Development Context

Read this file first, then consult [PROJECT_KNOWLEDGE.md](./PROJECT_KNOWLEDGE.md) for verified architecture, feature workflows, API/model details, known limitations, and the stabilization checklist.

## Project at a glance

Shreeva is a personal wellness and productivity application with a React client and an Express/Mongoose API backed by MongoDB. The client uses Vite, React Router, TanStack Query, and Axios. The server uses feature modules with routes, validation, controllers, services, and Mongoose models.

Frontend requests flow from a feature page through `client/src/api/index.js` and `client/src/api/axios.js` to a mounted route in `server/src/app.js`. Routes apply authentication and request validation, controllers adapt HTTP input/output, services own business rules and database work, and the central error middleware serializes failures.

## Critical conventions and business rules

- Feature APIs use the `{ success, data }` response envelope. Check the actual route/controller and helper before changing a contract.
- Derive user ownership from authenticated request context. Validate ownership of referenced records, not only their IDs.
- `UserSettings.currency` is canonical; legacy `User.currency` is a compatibility fallback.
- XP is server-authoritative and idempotent. `$inc` is for numeric values; dates such as `lastActiveDate` belong in `$set`.
- Date-only API inputs use UTC calendar-day semantics in the relevant filters. Preserve existing stored-date formats.
- Workout splits are user-owned with at most one active split per user. Split log references are optional for backward compatibility; validate split ownership and keep new user-owned models in settings export/delete inventories.
- Active workout plans may be switched only on Monday, Saturday, or Sunday in the request's validated IANA time zone; edits are allowed any day. Preserve server-side enforcement and the client confirmation when changing this rule.
- `DELETE /fitness/progress` intentionally removes only workout logs, skipped workout records, and body metrics in a transaction; it preserves training plans and earned XP.
- Use explicit React Query query functions and pass their `signal` through API helpers. The shared cache avoids focus refetches, does not automatically retry 4xx/429 errors, and applies a local cooldown from `Retry-After`.
- The non-auth API IP limiter is 300 requests per 15 minutes; auth endpoints have separate limits. Keep rate limiting enabled and preserve the `Retry-After` response behavior.
- Keep controllers focused on HTTP input, one service call, and the response. Services must not depend on `req` or `res`; use the shared async/error middleware pattern.
- Use the existing Zod validation, API helpers, React Query, and UI components before considering new abstractions or dependencies.
- Use `ConfirmModal` for destructive or irreversible client actions; do not interrupt ordinary navigation or clicks.

## Important files — modify with care

- `client/src/api/axios.js` and `client/src/api/index.js`: shared transport, auth refresh, and feature API contracts.
- `client/src/App.jsx` and `client/src/features/auth/AuthContext.jsx`: route protection and authentication lifecycle.
- `server/src/app.js`, `server/src/middleware/`, and `server/src/modules/auth/`: route mounting, request pipeline, and authentication.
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
