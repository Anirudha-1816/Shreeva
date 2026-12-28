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
