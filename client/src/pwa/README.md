# Shreeva PWA

Shreeva uses vite-plugin-pwa and Workbox for app-shell installation and offline opening.
The `/api` routes are always network-only, so private account data and photos are never cached.
Updates are prompted because automatic reloads can interrupt an active workout.

## Test locally

1. Run `npm run build`.
2. Run `npm run preview`.
3. Open the preview URL in Chrome or Edge.
4. Use DevTools, Application, Manifest and Service Workers.
5. Confirm installability and test offline app-shell opening.

For a real phone, serve the HTTPS build on a public address. Safari installs through Share, then Add to Home Screen.

## Replace placeholders

These app icons are rendered from the supplied Shreeva focus-tower symbol:

- `public/favicon.ico`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/icon-maskable-512.png`
- `public/icons/apple-touch-icon.png`

The source vector is `public/icons/focus-tower-symbol.svg`. Re-render the PNGs and ICO
from that source when the logo changes; keep the maskable mark inside the centered safe area.

## Update delivery

The app checks for a service-worker update at startup and every hour.
When a worker waits, Shreeva shows "New version available".
No update reload happens until the user presses "Update".
