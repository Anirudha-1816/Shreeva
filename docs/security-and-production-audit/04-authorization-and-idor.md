# Authorization and IDOR Audit

## Route authentication

All feature routers under `server/src/modules/*/routes/` found by source inspection mount `router.use(auth)` except public auth and health routes. Dashboard, tasks, habits, finance, fitness, journal, notes, goals, quests, leaderboard, settings, food, sleep, smoking, reviews, and push-reminder user routes require Bearer authentication.

## Ownership enforcement

Representative and test-covered owner scoping includes:
- Tasks: `{ userId }` and goal ownership checks
- Habits: `{ userId, habitId }`
- Fitness: `{ userId, metricId }`, split ownership, and workout session ownership
- Body-metric photos: `findOne({ _id: metricId, userId })`
- Goals/milestones: goal owner and linked task owner checks
- Settings/export/delete: authenticated `req.user._id`
- Dashboard: all initial model matches include `userId`
- Leaderboard: visibility setting gates profile photos and ranking

No confirmed blanket IDOR was found in these representative flows.

## Residual checks

- Push subscription save can reassign an existing globally unique endpoint to another authenticated `userId`; verify whether browser/endpoints make this practically exploitable.
- CSV export is owner-scoped in `exportToCSV`.
- Account export enumerates `USER_DATA_MODELS` with `userId`.
- Account deletion deletes the same model inventory for only `req.user._id`.

## Confirmed defenses

- Zod or Mongoose ObjectId validation is used on sensitive route parameters.
- The unsafe-key middleware rejects `.`, `$`, `__proto__`, `constructor`, and `prototype` names.
- Some controllers remove or ignore client-supplied `userId`.

## Runtime needed

- Complete MongoDB-backed CRUD tests for every route pair.
- Test cross-user read/update/delete paths with two throwaway accounts.
- Verify push endpoint ownership/reassignment behavior.
- Test signed leaderboard profile-photo URLs and visibility changes.

