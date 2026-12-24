# SHEEVA audit

Audit branch: `audit-and-fix.1`
Audit date: 2026-12-24

## Scope and verification limits

Reviewed the architecture and status docs, current client route/module inventory, relevant API routes/controllers/services/models, and the known leads in the master request. The source is authoritative where docs differ. The authenticated, database-backed module flows could not be exercised: `127.0.0.1:27017` was unavailable and `mongosh` is not installed. No `.env` values were read and no non-local database was used.

Baseline checks before application-code changes:

- Server: `npm test` — 71 passed.
- Client: `npm test` — 18 passed.
- Client: `npm run lint` — passed.
- Client: `npm run build` — passed.
- Frontend-only browser check: signup screen rendered at 360px, 768px, and 1440px with no document-width overflow. No signup submission or authenticated workflow was attempted.
- `SMOKE_TEST.md` contains the repeatable flows and records the database/runtime block.

Status meanings: **Open** = confirmed or high-confidence issue not yet fixed; **Blocked** = cannot be safely completed or verified without external setup/product input; **Verified** = targeted automated/browser evidence supports the stated behavior, not a live database end-to-end run.

## Findings

| ID | Module | Type | Priority | Evidence | Proposed fix | Size | Status |
|---|---|---|---|---|---|---|---|
| A-01 | Cross-module dates | bug | P0 | `server/src/utils/date.js` normalizes to UTC; habit/review/dashboard/finance services use UTC-day boundaries, while fitness groups by browser-local date. `UserSettings.timezone` is stored but not used for these day calculations. | Adopt one explicit per-user day-key/range policy across daily totals, logs, streaks, reviews, quests, and XP; preserve stored records and add tests at IST midnight plus historical-total/streak regression coverage before changing persistence semantics. | L | Blocked: no local replica set to validate historical streaks/totals safely |
| A-02 | Reviews | missing | P1 | `client/src/features/reviews/ReviewsPage.jsx` previously only queried/displayed the daily review; `server/src/modules/reviews/routes/review.routes.js` supports daily and weekly create/update. | Add daily and weekly write forms using existing endpoints, including validation, empty/error states, and update-on-existing behavior. | M | Fixed; client tests/lint/build pass, database flow unverified |
| A-03 | Habits | bug | P1 | `server/src/modules/habits/services/habitService.js` previously accepted one log per UTC date without checking `frequency`, `target`, `daysPerWeek`, or `specificDays`; the form exposed frequency/target but not schedule fields. | Define and enforce schedule semantics on the server, expose the required schedule fields, and test duplicate, weekly-target, and selected-day boundaries. | M | Fixed; focused server tests and client tests/lint/build pass, database flow unverified |
| A-04 | Gamification / XP | bug | P1 | `server/src/modules/gamification/services/xpService.js` checked for an existing `(userId, referenceId)` event, then separately inserted it. Concurrent same-reference requests could race into the unique index and surface a duplicate-key error. | Make duplicate-reference races return the existing idempotent result without applying XP twice; cover simultaneous/duplicate outcomes with a focused test. | M | Fixed; focused regression test and full server suite pass |
| A-05 | API rate limiting | bug | P1 | `server/src/app.js` uses the request IP limiter but does not configure Express `trust proxy`; repository docs describe both nginx/PM2 and Vercel/Render proxy deployments. | Set trusted proxy hops from the confirmed deployment topology (not `true` blindly) and test client IP/rate-limit behavior through that proxy. | S | Blocked: deployment topology conflicts |
| A-06 | Goals | missing | P2 | `client/src/features/goals/GoalsPage.jsx` had no milestone editor. The server could create milestones in a goal payload, but routes only exposed milestone completion, not a dedicated add operation. | Add a goal-detail milestone editor using an owner-scoped add operation that preserves existing milestone completion metadata. | M | Fixed; owner-scope tests and client build/lint pass, database flow unverified |
| A-07 | Fitness / body metrics | UX | P2 | `server/src/modules/fitness/routes/fitness.routes.js` exposed metric create/read/delete and photo updates, but no measurement update route; `BodyMetricsView.jsx` only created entries. | Add owner-scoped metric update validation/API/UI so measurement date, values, and notes can be corrected without deleting/recreating the entry. | M | Fixed; owner-scope tests and client build/lint pass, database flow unverified |
| A-08 | Tasks and finance recurrence | missing | P2 | Task recurrence is stored in the model/validator without a generation workflow. Finance has no recurring-rule routes; `processRecurring` in `financeService.js` is not mounted and references `originalTransaction`, which is not a schema path. | Complete a safe recurring workflow end-to-end or clearly mark unsupported recurrence fields so users are not led to expect scheduling. | L | Blocked: requires an end-to-end product/data design for recurring task generation and finance rule lifecycle; not safe to imply stored recurrence is functional |
| A-09 | Weekly quests | missing | P2 | `server/src/modules/quests/services/questService.js` selects a random weekly challenge on each request; there is no persisted weekly challenge model or completion route. | Persist a stable user/week challenge and add server-verified progress/completion and idempotent XP claiming. | M | Blocked: requires persistence, completion semantics, and progress verification against multiple activity modules; authenticated MongoDB workflow unavailable |
| A-10 | Public landing | UX | P2 | `client/src/Components/landing/index.jsx` previously redirected to signup although `LandingMobile.jsx` and `LandingDesktop.jsx` existed. | Render the separate responsive landing layouts at `/` and ensure their demo content has unique accessibility IDs. | M | Fixed; browser layout check at 360/768/1440 passed, backend session restore unverified |
| A-11 | Account recovery | missing | P2 | No forgot-password/reset route or client flow was found. No email delivery provider/configuration is present. | Add a secure expiring reset flow after the owner supplies an email provider and deployment secrets; do not claim recovery is available before delivery is tested. | L | Blocked: email provider/setup required |
| A-12 | Legal / signup | missing | P2 | Signup requires `termsAccepted`, but its terms/privacy copy is plain text and no terms or privacy routes/pages were found. | Obtain approved Terms and Privacy content, link it from signup, and make the accepted version auditable. | M | Blocked: owner/legal content required |
| A-13 | Operations | missing | P2 | No database backup/restore runbook or durable error-monitoring integration is present; server 5xx handling logs to `console.error`. | Configure encrypted automated backups with a tested restore procedure and production error monitoring/retention. | M | Blocked: deployment/service setup required |
| A-14 | Push reminders | missing | P2 | Code implements opt-in, VAPID sender, and IST scheduling, but no live delivery was verified; production requires VAPID secrets and a continuously running worker. | Run a controlled test subscription/delivery/expiry test after deployment secrets and worker topology are configured; keep the UI marked under development until then. | S | Blocked: production configuration required |
| A-15 | Deployment docs | cleanup | P2 | `README.md` documents Vercel/Render rewrites and also PM2/nginx; `PROGRESS.md` and `PROJECT_KNOWLEDGE.md` record this conflict. | Keep deploy configuration unchanged as requested; identify the authoritative production topology and reconcile setup/deployment docs afterward. | S | Blocked: owner confirmation required |
| A-16 | Analytics, calendar, onboarding, search | missing | P3 | The client has empty `analytics`, `calendar`, `onboarding`, and `search` feature folders; no routed workflows were found. | Re-evaluate only after core module flows are complete; prefer features backed by existing user data and keep each independently scoped. | L | Blocked/deferred: no new feature was selected because higher-priority existing workflows remain incomplete |

### Confirmed behavior / regressions already covered

- Fitness skip behavior has server tests asserting skipped workouts/exercises do not create or hide workout records.
- Workout ownership, split ownership, request validation, settings ownership/defaults, and quest model-key behavior have targeted server tests.
- These automated checks do not replace the blocked authenticated browser/database smoke test.

## New-feature ranking

No separate new feature is recommended in this pass. The current backlog already contains incomplete core workflows (date semantics, reviews, habit schedules, recovery, and recurring behavior); adding unrelated features before these are resolved would increase risk. The empty client areas above were inspected and remain deferred.

## Execution order

1. P0 date correctness; preserve historical records and verify timezone edges.
2. P1 reviews, habit schedule enforcement, XP race; resolve proxy topology before proxy configuration.
3. Cleanup and P2 flows, then P3 only after core fixes.
4. Update each finding status and `PROGRESS.md` as code/tests are completed. Do not mark live DB, production push, or proxy verification complete without the relevant environment.
