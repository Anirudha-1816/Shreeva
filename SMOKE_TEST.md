# Pre-change smoke test

## Safety and execution status

- Use only a disposable local/test MongoDB replica set. Never point this run at production or a shared database.
- Baseline run date: 2026-12-24.
- `server/npm test`: PASS, 71 tests.
- `client/npm test`: PASS, 18 tests.
- `client/npm run lint`: PASS.
- `client/npm run build`: PASS.
- Runtime smoke test: BLOCKED before signup. `127.0.0.1:27017` did not accept a connection and `mongosh` is unavailable. No database-backed account or module data was created. Do not start the app against the existing `server/.env` unless its URI is confirmed to point to a disposable local/test replica set.
- Frontend-only check: the signup form rendered at 360px, 768px, and 1440px with no document-width overflow (scroll width matched viewport width at each size). Session restoration received HTTP 401 because there was no test session; the signup route remained available after the startup screen. No signup submission or authenticated workflow was attempted.
- Landing check after audit fix: `/` rendered the mobile layout at 360px and desktop layout at 768px and 1440px, with no horizontal overflow. Browser console showed HTTP 500 responses during session restoration; because no local test database was available, their backend cause and authenticated navigation remain unverified.
- Post-change automated checks: `server/npm test` PASS, 81 tests; `client/npm test` PASS, 18 tests; `client/npm run lint` PASS; `client/npm run build` PASS. `git diff --check` PASS (Git emitted only line-ending conversion warnings).
- Focused regression tests cover goal milestone ownership, body metric edit ownership, habit weekly/weekday schedule enforcement, review validation, and concurrent duplicate XP references. These tests do not require a live MongoDB instance and are not substitutes for CRUD smoke testing.

## Setup and general checks

1. Start the server and client using an explicitly configured disposable replica-set URI.
2. At 360px, 768px, and 1440px widths, check that pages fit without unintended horizontal scrolling; verify keyboard focus, labels, error/loading/empty states, and that inputs remain visible when the mobile keyboard opens.
3. Sign up a throwaway user with valid data; verify field validation, duplicate-email handling, and successful redirect.
4. Log out and log back in; refresh the page and verify the session restores without exposing refresh tokens to client JavaScript.
5. For each feature below, create a uniquely named test record, view it in the list/detail and dashboard where applicable, edit it, reload and verify the edit, delete it with confirmation where appropriate, and verify it is gone. Repeat the feature flow at each viewport.
6. Leave a non-destructive record in each supported module; after the next local calendar day, sign back in and verify history remains while “today” totals/streaks use the intended day boundary.
7. Record each result, viewport, date/time/timezone, and any API or console error below. Do not use account deletion unless testing only with the disposable account and a working replica set.

## Module flow checklist

| Area | Create / primary action | View | Edit | Delete / expected limitation | 360px | 768px | 1440px | Next-day persistence |
|---|---|---|---|---|---|---|---|---|
| Tasks | Create and complete/reopen a Normal Task; create a Complex Task with multiple timed subtasks | List, filters, details, dashboard/today; verify progress and parent status | Edit task details and subtasks; complete/reopen subtasks and verify parent recalculation | Delete a subtask and task; verify zero-subtask parent stays incomplete and task deletion is confirmed | Not run | Not run | Not run | Not run |
| Habits | Create a habit and log it | Habit list, log history, streak | Edit habit and log notes if supported | Delete habit; verify associated-log behavior | Not run | Not run | Not run | Not run |
| Finance | Add income and expense; add budget/savings goal if UI supports it | Transactions, totals, budget, savings | Edit transaction and budget/goal if supported | Delete transaction and related supported records | Not run | Not run | Not run | Not run |
| Food and water | Log a meal and water | Daily meals, nutrition, water total | Edit meal if supported | Delete meal if supported; verify water adjustment | Not run | Not run | Not run | Not run |
| Fitness | Create/select a training split; log workout and body metric | Plan, workout history, progress, metric details | Edit split, completed workout, and body metric | Delete workout/metric; try full-day and exercise skip without losing logs | Not run | Not run | Not run | Not run |
| Sleep | Log bedtime, wake time, and quality | Latest entry, history, weekly summary | Edit an entry if supported | Delete an entry if supported | Not run | Not run | Not run | Not run |
| Smoking | Set reduction/quit profile; log cigarette/craving activity | Profile, activity, statistics | Update profile/log if supported | Delete activity if supported; check reset confirmation | Not run | Not run | Not run | Not run |
| Journal | Create an entry with mood/tags | Entry list and trends | Edit entry | Delete entry | Not run | Not run | Not run | Not run |
| Notes | Create a tagged note | List, pinned and archived views | Edit, pin/archive | Delete note | Not run | Not run | Not run | Not run |
| Goals | Create goal, add a milestone, and link a task if supported | Goal list, detail, progress | Edit goal; complete or add a milestone | Delete goal | Not run | Not run | Not run | Not run |
| Reviews | Submit daily and weekly reflections | View saved reflections | Update reflection | Delete if supported | Not run | Not run | Not run | Not run |
| Quests | Generate today's quests; complete one only after satisfying its requirement | Daily and weekly views | Not applicable unless UI supports it | Verify completion is idempotent; weekly challenge limitations noted | Not run | Not run | Not run | Not run |
| Gamification / leaderboard | Trigger an eligible activity; do not edit XP directly | XP, level, achievements, streak, leaderboard | Not applicable | Not applicable; verify XP remains server-controlled and visibility is opt-in | Not run | Not run | Not run | Not run |
| Settings / account | Change a reversible preference and module visibility | Profile, preferences, export availability | Change preference back | Test account deletion only with throwaway account and replica set | Not run | Not run | Not run | Not run |
| PWA / reminders | Install only where browser supports it; enable reminders only with configured test VAPID | Installed status and reminder state | Change subscription preference | Disable subscription; no live push assertion without configured test delivery | Not run | Not run | Not run | Not run |
| Analytics, calendar, onboarding, search | Check for an implemented user-facing route/action | Check empty/unavailable state | N/A unless implemented | N/A unless implemented | Not run | Not run | Not run | Not run |

## Results log

Only the unauthenticated signup screen was visually checked. No account or module CRUD flow has been run: the required disposable local replica-set database is unavailable. Automated baseline checks and the signup layout check are not substitutes for browser/database smoke testing. Re-run this checklist once that environment is available and record failures before relying on any runtime workflow as verified.
