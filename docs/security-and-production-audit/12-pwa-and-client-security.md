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

