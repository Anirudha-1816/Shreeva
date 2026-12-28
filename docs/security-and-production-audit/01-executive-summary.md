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

