# Test Audit

Merged from `docs/security-and-production-audit/*.md` and `PROGRESS.md`.

## Source: 01-executive-summary.md

# Shreeva Security, Reliability & Production Readiness Audit

## Scope

Static source audit of the Shreeva React/Vite client and Express/Mongoose server, with repository configuration and test evidence. Runtime database, real browser sessions, production secrets, reverse-proxy topology, Cloudinary configuration, and deployed push delivery were not available and are marked unverified.

## Priority summary

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `server/src/modules/auth/routes/auth.routes.js` | 34-38, 55-58 | Cookie-authenticated logout/refresh has an origin check that accepts requests with no Origin header and no independent CSRF token. | 8/10 |
| 2 | 🟡 MEDIUM | `server/src/config/dataBaseConnection.js` | 3-8 | Database startup reads only `MONGO_DB_URL`, while the environment validator and README accept `MONGO_URI`; deployments using `MONGO_URI` can pass validation and fail startup. | 9/10 |
| 3 | 🟡 MEDIUM | `server/src/app.js` | 31-43 | IP-based rate limiting does not configure a trusted proxy; proxy deployments can aggregate or misidentify client IPs. | 8/10 |
| 4 | 🟡 MEDIUM | `server/src/app.js`; `server/src/modules/auth/routes/auth.routes.js` | 31-43; 14-31 | Rate-limit state is in-memory and process-local, and login/signup mutations share 10 requests per IP per 15 minutes. | 7/10 |
| 5 | 🟡 MEDIUM | `server/src/config/env.js`; `server/src/modules/auth/middleware/refreshCookie.js` | 7-8; 10-16 | Production defaults refresh cookies to `SameSite=None`; same-origin deployments can use `Lax`, but no repository-enforced deployment mode prevents a risky configuration. | 7/10 |
| 6 | 🟡 MEDIUM | `server/src/modules/settings/services/settingsService.js` | 116-128 | Account deletion removes private Cloudinary photos outside MongoDB transactions and before the database transaction, creating partial-deletion and orphan-asset reliability risks. | 8/10 |
| 7 | 🟡 MEDIUM | `client/package.json` | dependency lock entry | Production dependency audit reports Axios `>=1.0.0 <1.22.0` vulnerable to allow-absolute-URLs/redirect behavior. | 9/10 |
| 8 | 🟡 MEDIUM | `server/src/app.js`; `deploy/nginx.conf` | 29-31; 30-32 | No application CSP is configured. React escaping protects most rendered text, but CSP would provide a missing second layer. | 7/10 |
| 9 | 🟡 MEDIUM | `server/src/modules/auth/services/auth.service.js` | 85-123 | Refresh rotation is strong but no explicit refresh-token reuse detection/incident revocation workflow is present beyond rejecting the rotated hash. | 6/10 |
| 10 | ⚪ LOW | `server/src/modules/auth/validations/auth.validator.js`; `server/src/modules/auth/services/auth.service.js` | 4-15; 35-42 | Signup accepts `termsAccepted` but does not persist the acceptance/version, weakening legal auditability. | 8/10 |
| 11 | ⚪ LOW | `server/ecosystem.config.cjs` | 5-13 | PM2 runs one process and no Redis/shared limiter or external scheduler is configured. | 7/10 |

No confirmed critical or high-severity source vulnerability was established. The CSRF finding is prioritized for implementation because logout and refresh mutate credentialed sessions.

## Positive controls confirmed

- Bearer access tokens are verified and feature routers use the auth middleware.
- Refresh tokens are signed, hashed in MongoDB, rotated atomically, and expire.
- Refresh cookies are HTTP-only; production enables Secure.
- Unsafe MongoDB keys beginning with `$`, containing `.`, or named `__proto__/constructor/prototype` are rejected across body/query/params.
- Login, signup, password, and upload validation are mostly Zod/Mongoose validated.
- Profile and body-metric uploads use memory storage, 5 MB limits, signature checks, private Cloudinary assets, and owner checks.
- Private API and photo responses are excluded from PWA runtime caching.
- Push notification URLs are restricted to the service-worker origin.
- 88 server tests and 23 client tests passed in this environment.

## Production blockers

1. Confirm and standardize MongoDB environment variables.
2. Confirm reverse-proxy topology and configure trusted proxy hops.
3. Replace or supplement memory rate limiting for multi-instance deployments.
4. Decide same-origin vs cross-origin cookie mode and add CSRF protection.
5. Complete live database/browser/Cloudinary and push-delivery verification.
6. Configure backups, monitoring, HTTPS headers, and secret management.

## Source: 02-audit-methodology-and-scope.md

# Audit Methodology and Scope

## Audited areas

- Express middleware and route mounting
- JWT, refresh cookies, login/signup, logout
- CORS, origin trust, CSRF exposure
- Zod/Mongoose validation
- MongoDB queries and user ownership
- Express rate limits
- Profile and body-metric uploads
- Cloudinary private assets
- PWA/service-worker caching
- Push subscription handling and scheduler
- Account export/deletion
- Environment validation and deployment files
- Dependency advisories
- Existing documentation versus source implementation

## Evidence sources

- `server/src/app.js`
- `server/src/middleware/`
- `server/src/config/`
- `server/src/modules/*/{routes,controllers,services,models,validations,middleware}/`
- `client/src/api/`, `client/src/features/auth/`, `client/src/App.jsx`, `client/pwa.config.js`, `client/public/push-handler.js`
- `deploy/nginx.conf`, `client/vercel.json`, `server/ecosystem.config.cjs`
- `README.md`, `PROGRESS.md`, `PROJECT_KNOWLEDGE.md`, `handoff.md`, `SMOKE_TEST.md`
- Server/client unit and route tests
- `npm audit --omit=dev`

## Method

1. Trace public and authenticated routes.
2. Trace request data through validator/controller/service/model.
3. Search for owner filters on reads, updates, deletes, and related references.
4. Compare cookie and CORS behavior across same-origin/cross-origin assumptions.
5. Check external asset, push, scheduler, and account-deletion workflows.
6. Separate confirmed behavior, potential risk, and unverified deployment state.

## Not verified

- Deployed MongoDB network policy
- Actual Render/Vercel environment variables
- Reverse-proxy headers and client IP forwarding
- Real Cloudinary account delivery/delete policy
- HTTPS/TLS configuration
- Browser CSRF behavior in production
- Closed-browser push delivery
- Backup, monitoring, and alerting setup
- Redis or multi-instance deployments

## Source: 03-authentication.md

# Authentication Audit

## Access authentication

`server/src/middleware/auth.middleware.js` requires `Authorization: Bearer <token>`, verifies the JWT with `JWT_ACCESS_SECRET`, loads `User`, and attaches `req.user`. This is used by all feature routers discovered; auth routes use separate logic.

Confirmed:
- 15-minute access expiry is configured in `server/src/config/env.js`.
- Access tokens are held in memory by `client/src/api/axios.js`.
- Feature pages rely on a server auth guard and client route guards in `client/src/App.jsx`.

## Password authentication

`server/src/modules/auth/services/auth.service.js`:
- Uses bcrypt cost 12.
- Uses generic invalid-credentials responses.
- Rejects duplicate signup email.
- Removes password from successful user objects.

Potential gaps:
- No login lockout or exponential account lockout. There are IP limiters but no per-account controls.
- No password-reset/recovery workflow or reset-token model.
- Signup and login have Origin checks plus IP limiters.

## Refresh sessions

- Refresh JWT includes `userId`, `sessionId`, `tokenType`, and `jti`.
- The raw refresh token is cookie-only.
- MongoDB stores only a SHA-256 token hash.
- `findOneAndUpdate` atomically checks hash/session/expiry and rotates the hash.
- Expired/replayed refresh tokens are rejected.

## Session invalidation

Logout verifies a refresh JWT where possible and deletes the matching refresh-session document, then clears the cookie. Account deletion deletes all refresh sessions for the user.

No confirmed password-change or “logout all sessions” workflow exists. Old access tokens remain valid until their 15-minute expiry even after refresh-session logout.

## Risk

| Risk | Severity | Evidence | Status |
|---|---|---|---|
| No account lockout/reset flow | MEDIUM | Auth route/service source | Potential |
| Refresh logout not protected by independent CSRF token | MEDIUM | `trustedClientOrigin.middleware.js`, auth routes | Confirmed design gap |
| Access token remains valid briefly after logout/account deletion | LOW | JWT auth does not maintain a revocation blocklist | Potential |

## Source: 04-authorization-and-idor.md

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

## Source: 05-rate-limiting.md

# Rate-Limiting Audit

## Independent examination

The global limiter in `server/src/app.js` applies to all non-auth API paths:
- 300 requests
- 15-minute window
- standard `RateLimit-*` headers
- no legacy `X-RateLimit-*` headers
- JSON 429 envelope
- auth paths are excluded

Authentication has separate limiters in `server/src/modules/auth/routes/auth.routes.js`:
- signup/login/logout mutations: 10 per 15 minutes per IP
- refresh: 60 per 15 minutes per IP
- auth reads/photo reads: 60 per 15 minutes per IP

The refresh cookie, login, signup, and logout routes also pass through the origin middleware.

## Client behavior

`client/src/api/axios.js` honors `Retry-After`, applies local cooldowns by route scope, and does not retry 429 responses through React Query.

## Confirmed gaps

1. `trust proxy` is not configured.
   - Express `req.ip` may represent the reverse proxy’s IP rather than the browser.
   - One proxy address can share a bucket; attacker IP rotation can evade.
2. Limiters use process memory.
   - PM2/multiple replicas do not share counts.
   - Restart or scale-out resets limits.
3. No Redis or durable distributed store is implemented.
4. No account-level login limiter is implemented.

## Risk rating

MEDIUM. It slows common abuse and is independently covered by tests, but it is not a reliable distributed production brute-force control until proxy topology and a shared store are addressed.

## Source: 06-csrf-cors-cookies.md

# CSRF, CORS, and Cookie Audit

## CORS

`server/src/app.js` uses `cors` with credentials and an origin callback. `server/src/config/clientOrigins.js` builds allowed origins from `CLIENT_URL`, `CLIENT_URLS`, and development localhost origins.

Confirmed:
- Credentialed CORS rejects an untrusted Origin in normal CORS handling.
- `Retry-After` is exposed.
- Tests cover trusted credentialed origins.

## Origin middleware

`trustedClientOrigin` calls `isTrustedClientOrigin(req.get('origin'))`. `isTrustedClientOrigin` currently returns true when origin is absent.

This affects signup, login, logout, and refresh. CORS itself does not require Origin for non-browser requests, so missing-Origin requests can reach state-changing auth routes.

## CSRF finding

No anti-CSRF token, double-submit cookie, custom required header, or `Sec-Fetch-Site` enforcement is implemented.

- Logout is credentialed through the refresh cookie and does not require the Bearer access token.
- Refresh is credentialed through the refresh cookie and mutates the session.
- Logout/refresh perform state-changing operations.

Risk is reduced when cookies use `SameSite=Lax/Strict`, but it is not eliminated for same-site or missing-Origin requests.

## Cookie configuration

`server/src/modules/auth/middleware/refreshCookie.js` sets:
- `httpOnly: true`
- `secure: true` in production
- `sameSite` from configuration
- 30-day `maxAge`
- path `/api/v1/auth`
- optional domain

The default is `Lax` in development and `None` in production. README recommends `Lax` for same-origin Vercel deployments. The implementation does not require a same-origin configuration.

## Recommended minimum

- Prefer `SameSite=Lax` for same-site frontend/backend proxy deployments.
- Reject missing Origin for cookie-authenticated mutations in production.
- Add a CSRF token for logout and refresh or require an authenticated custom header that browsers cannot add in a cross-origin form request.
- Keep host-only cookies unless parent-domain sharing is deliberately required.

## Source: 07-input-validation-nosql-injection.md

# Input Validation and NoSQL Injection Audit

## Key rejection

`server/src/app.js` recursively rejects:
- keys starting with `$`
- keys containing `.`
- `__proto__`
- `constructor`
- `prototype`

It checks `req.body`, `req.query`, and `req.params` before routes. This is a strong baseline against MongoDB operator and prototype-key abuse.

## Zod validation

Many write routes use Zod schemas:
- auth
- tasks
- habits
- finance
- fitness
- food
- journal
- goals
- settings
- pushes
- reviews

`validate()` replaces `req.body` with transformed Zod output. Controllers generally use the service payload only.

## Mongoose and ownership

Mongoose schemas enforce selected types, enums, lengths, ranges, and required fields. Some query parameters remain route/controller-specific rather than uniformly Zod-validated.

## Positive tests

Server tests cover invalid dates, ownership references, malformed workout data, validation envelope details, and unsupported fields. The 88-test server suite passed.

## Residual risk

- Query parameter schemas are not uniform across every feature.
- Numeric parsing may allow unexpected values in some endpoint-specific code.
- Pagination limits should be audited endpoint by endpoint for large-result and resource-exhaustion behavior.
- Regex searches, if used, should escape user input rather than compile raw regex.

No confirmed NoSQL operator-injection vulnerability was found in the source inspected.

## Source: 08-xss-and-output-security.md

# XSS and Output Security Audit

## React rendering

The client uses JSX variable rendering and no `dangerouslySetInnerHTML` or `innerHTML` usage was found in `client/src`.

This significantly reduces stored/reflected XSS risk because React escapes text inserted by JSX.

## Backend response security

- The error handler hides 5xx messages from clients and includes an error stack only in development.
- API responses use JSON envelopes.
- Profile photos are served as image blobs with `nosniff`, fixed length, private cache headers, and signature validation.
- Body-metric photos are stored private and downloaded through signed short-lived URLs.

## Missing defense

No application CSP is explicitly configured. Helmet is used, but Helmet alone does not provide a project-specific CSP in `server/src/app.js`.

`deploy/nginx.conf` adds `X-Frame-Options`, `nosniff`, and deprecated `X-XSS-Protection`, but no CSP or Referrer-Policy.

## Risk

MEDIUM as defense-in-depth, LOW for confirmed exploitability because the main React rendering layer escapes text and no unsafe HTML sinks were found.

## Source: 09-file-upload-security.md

# File Upload Security Audit

## Profile photos

`server/src/modules/auth/middleware/profilePhotoUpload.js`:
- Multer memory storage
- 5 MB limit
- exactly one file
- signature detection for JPEG, PNG, and WebP

`server/src/modules/auth/services/profilePhotoService.js`:
- rechecks size and signature
- stores in Cloudinary as authenticated/private assets
- uses random public IDs
- fetches private assets through 60-second signed URLs
- validates downloaded size and signature
- sends image bytes only with `X-Content-Type-Options: nosniff`

## Body-metric photos

`server/src/modules/fitness/middleware/bodyMetricPhotoUpload.js` and `bodyMetricPhotoService.js` implement the same 5 MB, signature, private-asset, owner-scoped, and short-lived retrieval pattern.

## Confirmed controls

- No disk writes on the Express server
- Owner scoping for metric photo operations
- Private asset type
- Size and signature revalidation
- No public Cloudinary URL is returned
- Tests cover MIME signatures and limits

## Residual risks

- Signature checks do not fully parse/decode image structure and cannot prove image safety.
- MIME signatures alone do not detect polyglot or malformed image files.
- Cloudinary processing configuration and account restrictions were not inspected.
- Multer `fields: 0` and `parts: 1` are used for profile uploads, but route-level behavior should be integration-tested.
- Private-download and Cloudinary credential configuration is deployment-dependent.

*** Add File: docs/security-and-production-audit/10-secrets-and-environment.md
# Secrets and Environment Audit

## JWT secrets

`server/src/config/env.js` validates:
- production JWT access/refresh secrets are present
- each is at least 32 characters
- placeholder values are rejected
- access and refresh secrets differ

Development intentionally generates ephemeral secrets and warns that sessions reset after restart.

## VAPID

Production requires public key, private key, and subject together. Private keys are not documented in source and `.env` is excluded by `.gitignore`.

## Cloudinary

`CLOUD_NAME`, `CLOUD_API`, and `CLOUD_SECRET` are read at operation time. Missing configuration returns 503 rather than storing public assets.

## Database mismatch

`env.js` accepts `MONGO_URI` or `MONGO_DB_URL`, but `dataBaseConnection.js` reads only `MONGO_DB_URL`. This is a confirmed deployment startup defect.

## Secret risk

No literal secrets were found in tracked source. `.env` files are present locally but excluded by `.gitignore`.

Runtime verification is required for:
- production secret values and rotation
- Cloudinary private delivery mode
- VAPID configuration
- auth cookie domain/SameSite
- MongoDB URI and network restrictions

## Source: 10-secrets-and-environment.md

# Secrets and Environment Audit

## JWT secrets

`server/src/config/env.js` validates:
- production JWT access/refresh secrets are present
- each secret is at least 32 characters
- placeholder values are rejected
- access and refresh secrets differ

Development intentionally generates ephemeral secrets and warns that sessions reset after restart.

## VAPID

Production requires public key, private key, and subject together. Private keys are not documented in source and `server/.env` is excluded by `.gitignore`.

## Cloudinary

`CLOUD_NAME`, `CLOUD_API`, and `CLOUD_SECRET` are read at operation time. Missing configuration returns 503 rather than storing public assets.

## Database mismatch

`server/src/config/env.js` accepts `MONGO_URI` or `MONGO_DB_URL`, but `server/src/config/dataBaseConnection.js` reads only `MONGO_DB_URL`. This is a confirmed deployment startup defect.

## Repository secret check

No literal secrets were found in tracked source. Local `.env` files are present but excluded by `.gitignore`.

Runtime verification is required for:
- production secret values and rotation
- Cloudinary private delivery mode
- VAPID configuration
- auth cookie domain and SameSite
- MongoDB URI and network restrictions

## Source: 11-database-security.md

# Database Security Audit

## MongoDB owner scoping

The dashboard and feature services consistently pass `userId` into initial matches/queries. Cross-user references are additionally validated in selected task, goal, fitness, and photo workflows.

## Unsafe operators

The app rejects unsafe keys at the HTTP boundary. Mongoose/ObjectId casts also convert invalid IDs to controlled 400 responses in the error handler.

## Refresh-token storage

Only a SHA-256 refresh-token hash is stored. Raw refresh tokens are never returned by refresh/Mongo code, though signup/login controllers expose the cookie and return no raw refresh token.

## Transactions

Account deletion uses `mongoose.startSession()` and `withTransaction()` for MongoDB document deletions. Account deletion also requires Cloudinary cleanup outside that transaction.

MongoDB transactions require replica set or Atlas. Tests cover transaction inventory conceptually but do not exercise a live database.

## Residual database risks

- `MONGO_DB_URL`/`MONGO_URI` mismatch
- No source-code migration framework
- No database backup/restore automation documented
- No MongoDB TLS/network policy can be confirmed from source
- TTL index expiration is available for refresh tokens, subject to MongoDB TTL timing
- No database audit logging or durable security log integration

## Source: 12-pwa-and-client-security.md

# PWA and Client Security Audit

## Authentication state

The access token is held in an Axios module variable, not localStorage. The refresh cookie is HTTP-only. Logout clears client state and the server cookie.

## PWA caching

`client/pwa.config.js` uses:
- prompt service-worker updates
- app-shell/static precaching
- `NetworkOnly` GET/POST/PUT/PATCH/DELETE rules for `/api/*`
- navigation fallback denying `/api/*`

Private API responses should not enter Workbox runtime caches. This is confirmed by configuration.

## Client storage

The only `localStorage` findings are UI preferences, PWA hints, and photo visibility state. No access token or refresh token is stored in localStorage.

## Dependency finding

`npm audit --omit=dev` reports moderate Axios advisory GHSA-26pv-57r2-4g6r for Axios versions from 1.0.0 through 1.21.1. The installed direct dependency range resolves to a vulnerable version. Upgrade and retest API base URL handling.

## XSS

No `innerHTML`, `dangerouslySetInnerHTML`, `document.write`, or direct `eval` usage was found in `client/src`.

## PWA residual risks

- Service worker update UX is prompt-based; stale app shell persistence depends on browser update behavior.
- CSP is absent.
- `beforeinstallprompt` and permission flows are browser-dependent.
- Real installed-app authentication/PWA navigation was not browser-tested.

## Source: 13-push-notifications.md

# Push Notification Audit

## Subscription validation

Supported HTTPS push hosts are allowlisted. The endpoint, p256dh, auth, and optional expiration are strict-Zod validated.

Subscription storage:
- endpoint and keys are excluded from normal Mongoose queries
- endpoint is unique
- userId can be reassigned if the endpoint already exists

This is a potential subscription ownership/assignment risk that should be tested.

## Delivery

The IST scheduler runs only if VAPID values are configured. It creates a unique per-user/per-day `DailyReminderDelivery` document before sending. A one-process PM2/scheduler cannot establish duplicate prevention across duplicate worker processes unless Mongo unique creation is used consistently.

Expired subscriptions are deleted. 404/410 subscriptions are removed.

## Payload and click handling

Push payload URLs are constrained to the same origin in `push-handler.js`; invalid origins fall back to `/app/dashboard`.

## Production gaps

- Live delivery unverified
- Scheduler requires a continuously running process
- serverless deployments require an external scheduler
- VAPID private key must be deployment-only
- no distributed scheduler lock beyond the daily Mongo document claim

## Source: 14-backend-reliability.md

# Backend Reliability Audit

## Startup

Startup validates environment, connects MongoDB, initializes push indexes/scheduler, then listens.

Confirmed problems:
- MongoDB mismatch can prevent startup if only `MONGO_URI` is set.
- Production VAPID variables are required even if the feature is intentionally disabled.
- Ephemeral development JWT secrets intentionally invalidate sessions after restart.

## Shutdown

SIGTERM/SIGINT stop the push cron and close the HTTP server. Database connection shutdown is not explicitly handled.

## Errors

The central error handler hides 5xx messages and logs server errors. Development exposes stack traces. Rate-limit responses contain JSON envelopes and `Retry-After`.

## External operations

Cloudinary calls have bounded retrieval timeouts and cleanup logic. Push sends are Promise.all per subscription and update delivery status.

## Account deletion

Cloudinary photo cleanup occurs before MongoDB transaction. A partial external-asset deletion can leave account deletion inconsistent. The transaction requires a replica set.

## Missing production controls

- No durable error monitoring/trace sink
- No backup/restore runbook
- No database migrations
- No load shedding beyond body size and rate limits
- No health detail for MongoDB/dependency status
- Health endpoint does not report dependency readiness
- No explicit DB TLS/pool policy beyond Mongoose defaults

## Source: 15-production-infrastructure.md

# Production Infrastructure Audit

## Deployment modes

The repository contains:
- Vercel rewrite to a hardcoded Render API
- Nginx upstream on port 5000
- PM2 fork configuration

The topology is not uniquely authoritative.

## Nginx

`deploy/nginx.conf`:
- redirects HTTP to HTTPS
- TLS protocols 1.2/1.3
- 30-second proxy timeouts
- 6 MB photo-route body limit
- security headers
- static asset cache
- SPA fallback
- proxy forwarding headers

Missing from the file:
- certificate values
- HSTS
- CSP
- Referrer-Policy
- Permissions-Policy
- certificate validation process
- backup/monitoring

## Vercel

`client/vercel.json` proxies `/api/*` to Render. This can keep browser requests same-site and allow `SameSite=Lax`.

The hardcoded destination must be operationally confirmed.

## Multi-instance risk

The Express limiter is in-process. PM2/Nginx/Render topology and trust proxy settings determine whether IP protection works. The push scheduler can execute once per running process unless Mongo claims are sufficient.

## Required runtime verification

- HTTPS/TLS
- proxy client-IP headers
- cookie domain/SameSite
- database network source restrictions
- Cloudinary account restrictions
- persistent worker or external scheduler
- logging and backups
- secrets outside source control

## Source: 16-findings-register.md

# Findings Register

| ID | Area | Severity | Confidence | Status | Evidence |
|---|---|---|---|---|---|
| SPR-01 | CSRF/cookies | MEDIUM | 8/10 | Confirmed design gap | `trustedClientOrigin.middleware.js:4-8`; `auth.routes.js:34-38,55-58` |
| SPR-02 | Database startup | MEDIUM | 9/10 | Confirmed | `env.js:22-23,42-45`; `dataBaseConnection.js:3-8` |
| SPR-03 | Proxy/rate limiting | MEDIUM | 8/10 | Confirmed potential | `app.js:31-43`; no `trust proxy` setting |
| SPR-04 | Distributed limiting | MEDIUM | 7/10 | Confirmed limitation | In-memory express-rate-limit |
| SPR-05 | Cookie mode | MEDIUM | 7/10 | Potential | Production defaults `SameSite=None` |
| SPR-06 | Account deletion | MEDIUM | 8/10 | Reliability gap | `settingsService.js:116-128` |
| SPR-07 | Dependency | MEDIUM | 9/10 | Confirmed advisory | Axios npm audit |
| SPR-08 | CSP/headers | MEDIUM | 7/10 | Confirmed missing | `app.js`, `deploy/nginx.conf` |
| SPR-09 | Refresh reuse | LOW/MEDIUM | 6/10 | Potential | No reuse incident workflow |
| SPR-10 | Signup terms | LOW | 8/10 | Confirmed model gap | Terms accepted but not persisted |
| SPR-11 | PM2/scheduler | LOW/MEDIUM | 7/10 | Operational gap | Single-process config |

## No confirmed critical/high source vulnerability

No direct SQL injection, confirmed IDOR, confirmed private-data cache leak, or raw-refresh-token storage was found in static source inspection.

## Dependency result

- Server: zero production audit vulnerabilities.
- Client: one moderate Axios advisory.
- 88 server tests passed.
- 23 client tests passed.

## Source: 17-agent-3-implementation-prompts.md

# Agent 3 Ready-to-Use Implementation Prompts

Use these prompts one at a time. Agent 3 must not change unrelated code or documentation. It must add focused tests and report diffs.

## Prompt 1: Fix CSRF and cookie origin handling

```text
Implement SPR-01 in the Shreeva Express auth flow. Read server/src/config/clientOrigins.js,
server/src/middleware/trustedClientOrigin.middleware.js,
server/src/modules/auth/routes/auth.routes.js,
server/src/modules/auth/middleware/refreshCookie.js, and auth tests.

Requirements:
- Production cookie-authenticated logout and refresh must require explicit anti-CSRF evidence.
- Preserve same-origin and trusted-origin behavior.
- Reject missing Origin headers in production for cookie-authenticated mutations.
- Do not break development localhost flows.
- Add focused tests for trusted Origin, missing Origin, untrusted Origin, refresh, and logout.
- Do not add or expose a secret in client source.
```

## Prompt 2: Standardize MongoDB environment configuration

```text
Fix SPR-02. Read server/src/config/env.js, server/src/config/dataBaseConnection.js,
server/server.js, server/.env.example, and README.md.

Requirements:
- Define one canonical MongoDB variable and preserve only a deliberate compatibility alias.
- Ensure env validation and startup read the same variable.
- Update startup tests and .env examples.
- Do not expose or copy existing .env values.
- Test missing and malformed Mongo configuration.
```

## Prompt 3: Configure rate limiting for proxy deployments

```text
Fix SPR-03 and SPR-04 appropriately for Shreeva.

Read server/src/app.js, auth.routes.js, server/server.js, ecosystem.config.cjs,
deploy/nginx.conf, client/vercel.json, and rate-limit tests.

Requirements:
- Determine an implementation based on confirmed deployment topology.
- Do not blindly set trust proxy to true.
- Add trusted proxy hop configuration only if safe.
- Add a distributed store option for multi-instance production where practical.
- Preserve 300/15m global and auth-specific limits and Retry-After behavior.
- Add proxy/IP and 429 tests.
```

## Prompt 4: Secure cookie SameSite deployment mode

```text
Review SPR-05. Read env.js, refreshCookie.js, auth refresh tests, and README.md.

Requirements:
- Define SameSite behavior for same-origin and cross-origin deployments.
- Default same-origin production to Lax.
- Reject unsafe configuration combinations.
- Do not remove Secure or HTTP-only.
- Document runtime verification needed.
```

## Prompt 5: Make account deletion reliable

```text
Fix SPR-06. Read settingsService.js, bodyMetricPhotoService.js,
pushReminderService.js, settings routes/controllers, and account deletion tests.

Requirements:
- Prevent irreversible external photo deletion before database deletion succeeds.
- Add compensation or staged deletion behavior for MongoDB and Cloudinary failures.
- Preserve MongoDB transaction behavior.
- Ensure no orphan Cloudinary asset or silently partial account deletion.
- Add failure and rollback tests.
```

## Prompt 6: Upgrade Axios dependency

```text
Resolve SPR-07 in the client.

Requirements:
- Update Axios to a non-vulnerable maintained version.
- Preserve the same-origin base URL, credentials, refresh, 401 retry, and Retry-After behavior.
- Run npm test, npm run lint, npm run build, and npm audit.
- Do not change application behavior outside the dependency upgrade.
```

## Prompt 7: Add CSP and security headers

```text
Fix SPR-08 after verifying which CSP sources the Vite app and Google Fonts require.

Read server/src/app.js, deploy/nginx.conf, client/index.html,
client/src/index.css, client/vite.config.js, and PWA output.

Requirements:
- Add CSP in one authoritative deployment layer.
- Preserve scripts/styles/images/fonts/Web Workers/PWA worker behavior.
- Add HSTS and Referrer-Policy where HTTPS is confirmed.
- Avoid unsafe-inline/eval unless proven necessary.
- Test the built PWA and auth routes.
```

## Prompt 8: Improve refresh reuse detection

```text
Harden refresh-token handling for SPR-09.

Read auth.service.js, refreshToken.model.js, auth-refresh tests,
and logout handling.

Requirements:
- Detect reuse of an already-rotated or revoked refresh token if feasible.
- Preserve atomic rotation and generic 401 responses.
- Decide whether reuse should revoke only the session or all user sessions.
- Add concurrent-reuse tests.
- Do not reveal session IDs or raw refresh tokens in logs or responses.
```

## Prompt 9: Add login/account abuse controls

```text
Implement account-level abuse controls beyond IP rate limiting.

Read auth routes/service/tests and env.js.

Requirements:
- Avoid account lockout denial-of-service without clear recovery.
- Prefer progressive delay, generic responses, and refresh-audit logging.
- Keep password hashes and raw credentials out of logs.
- Add tests for repeated login and distributed IP behavior.
```

## Prompt 10: Implement real password recovery only after email provider selection

```text
The repository has no password recovery workflow.

Requirements:
- Do not implement until an approved email provider and secret management approach are selected.
- Design expiring single-use reset tokens hashed in MongoDB.
- Require a generic response and revocation of sessions after password reset.
- Add email delivery, reset, expiry, reuse, and audit tests.
```

## Prompt 11: Complete push-subscription ownership checks

```text
Review push subscription assignment under subscription save/remove.

Read pushReminderService.js, pushReminder.validator.js,
pushSubscription.model.js, and push reminder tests.

Requirements:
- Prevent one account from reassigning another user's existing endpoint without proof of ownership.
- Preserve endpoint uniqueness and remove behavior.
- Enforce HTTPS trusted push hosts.
- Add two-account endpoint reassignment tests.
```

## Prompt 12: Complete runtime verification

```text
Create or run a disposable replica-set smoke environment for Shreeva.

Requirements:
- Never point this at production or shared data.
- Verify auth, refresh, logout, cross-user routes, upload, account deletion,
  CORS/cookies, PWA, push, proxy IP limiting, backup, and restore.
- Record every runtime result, environment, date, and limitation.
- Do not mark unverified findings verified without evidence.
```

## Source: PROGRESS.md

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
- **Dashboard analytics:** Protected range-filtered aggregations back the responsive dashboard summary and Recharts visualizations for tasks, quests, XP, finance, habits, fitness metrics, journal mood counts, and notes. Charts are lazy-loaded, timezone-aware, and omit disabled modules.
- **Dashboard premium UI:** The dashboard now groups analytics into Today, finance, fitness, habits, tasks/quests, XP, and reflection sections. It has a stronger XP/level focal area, contextual empty states with icons/actions, improved chart cards and section spacing, and responsive mobile/tablet/desktop layouts. Implausible stored weight entries are identified for review in the Fitness page instead of changing or deleting the existing record.
- **Startup:** The animated Shreeva splash runs before app initialization. `/` redirects authenticated users to the dashboard and unauthenticated users to login; no public marketing landing route remains.

## Known incomplete or unverified work

- Weekly challenges are selected and returned, but are not persisted and do not have a completion workflow.
- Task recurrence is stored without task generation. Recurring finance has no complete route-backed create/manage/scheduling workflow; the existing processor is unmounted and references a nonexistent schema path.
- Day boundaries still differ across modules (UTC versus browser-local); per-user timezone consistency and historical totals/streak preservation are unresolved.
- Dashboard savings show current goal progress, not a historical trend, because contribution dates are not stored. Historical pending quests cannot be derived; displayed quest history is based on XP completion events. Task status history is also not stored, so the status chart shows the current status of tasks created during the chosen range.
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

Most recently verified: 88 server tests and 22 client tests passed; client lint and production build passed. Dashboard timezone boundaries, owner scoping, range filters, disabled modules, empty periods, saved units, and client chart helpers have focused tests. The production build isolates Recharts into a lazy vendor chunk (526.64 kB / 150.14 kB gzip); the dashboard UI and chart module remain smaller. Fixture-based browser checks passed at 360, 768, and 1440 px with no horizontal overflow. Authenticated browser flows and database-backed workflows remain unverified because no disposable local MongoDB replica set is available.

## Audit work completed

The current audit and repeatable smoke checklist are in [AUDIT.md](./AUDIT.md) and [SMOKE_TEST.md](./SMOKE_TEST.md). Fixed: review submission/server validation, habit schedule enforcement, same-reference XP race handling, goal milestone creation, body metric editing, and the active responsive landing route. Each change has targeted regression coverage. Remaining environment/product-dependent findings are explicitly blocked or deferred in the audit; no production database, deployment secrets, or deploy settings were changed.

## API reference

The API base path is `/api/v1`. See [README.md](./README.md) for documented endpoints. Feature routes are mounted in `server/src/app.js`; check their route, controller, service, and model before relying on an API helper as the contract.
