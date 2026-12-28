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

