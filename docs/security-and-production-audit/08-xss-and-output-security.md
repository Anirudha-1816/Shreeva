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

