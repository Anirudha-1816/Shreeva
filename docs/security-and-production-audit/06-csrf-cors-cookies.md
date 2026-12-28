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

