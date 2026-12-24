# Shreeva PWA

Shreeva uses `vite-plugin-pwa` and Workbox for its installable app shell and static-asset caching. API routes are network-only; private account data is not cached for offline use. Service-worker updates wait for the user to choose **Update** so an active workout is not interrupted.

## Installation

The Settings page uses `InstallMenuItem` and `usePwaInstall`:

- When the browser emits `beforeinstallprompt`, **Install Shreeva** opens the native install prompt.
- If that prompt is unavailable, **How to install** reveals browser-specific guidance (including Safari's Share → Add to Home Screen flow).
- When the app is detected in standalone mode or the browser emits `appinstalled`, Settings reports that it is installed.

The browser controls eligibility and final installation. Serve production builds over HTTPS; localhost is a secure context for development.

## Push reminders

Push reminders use the same generated Workbox service worker. `pwa.config.js` imports `public/push-handler.js` into it; do not register a second worker. The handler displays push payloads and opens the Shreeva dashboard when a notification is clicked.

The user must opt in from Settings. Notification permission is requested in response to that user action, not on page load. Push requires browser support, a secure context, the backend's VAPID configuration, and the long-running scheduler process. The scheduler targets 12:30 PM Asia/Kolkata, with a unique per-user/day MongoDB delivery record. Closed-browser delivery varies by browser and operating system. The root [README](../../../README.md) documents backend setup and operational limits.

## Verify a production build

1. Run `npm run build`.
2. Run `npm run preview`.
3. Open the preview URL in a supported browser.
4. Inspect **DevTools → Application → Manifest** and **Service Workers**.
5. Test installation, notification permission after opting in, and offline app-shell opening.

For a real phone, serve the HTTPS build from a reachable address.

## App icons

The PWA icons are rendered from the Shreeva focus-tower symbol:

- `public/favicon.ico`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/icon-maskable-512.png`
- `public/icons/apple-touch-icon.png`

The source vector is `public/icons/focus-tower-symbol.svg`. Re-render the PNGs and ICO from that source when the logo changes; keep the maskable mark inside the centered safe area.

## Update delivery

The app checks for a service-worker update at startup and every hour. When a worker waits, Shreeva shows **New version available**. The app reloads only after the user presses **Update**.
