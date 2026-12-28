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

