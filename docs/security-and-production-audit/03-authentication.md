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

