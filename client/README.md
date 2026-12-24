# Shreeva client

The client is a React single-page application built with Vite. Feature screens live in `src/features`, shared UI is in `src/Components`, and API helpers are centralized in `src/api`.

## Setup and commands

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

The Vite server runs on port `5173` and proxies `/api` requests to the backend. It reads `PORT` from `../server/.env` (default `5000`); set `VITE_API_PROXY_TARGET` in the client environment to override the target.

Available checks:

```bash
npm test
npm run lint
npm run build
```

## Progressive Web App

The PWA manifest and Workbox service worker are configured in `pwa.config.js`. Build and preview the production app to test installation and service-worker behavior:

```bash
npm run build
npm run preview
```

Settings provides an install button when the browser exposes its native install prompt. Otherwise, **How to install** displays browser instructions. A secure context is required for installation and push APIs; localhost is treated as secure for development.

Push reminders use the generated Workbox service worker and the handler at `public/push-handler.js`; do not add another service-worker registration. The reminder opt-in is in Settings and asks for notification permission only after a user action. Backend VAPID and scheduler configuration is documented in the root [README](../README.md).

## Feature code

- `src/App.jsx`: client routes and authentication guards.
- `src/features/`: feature pages and workflows.
- `src/api/`: Axios transport, error handling, and feature API helpers.
- `src/pwa/`: install UX, offline status, and service-worker update UI.
- `public/`: static assets copied into the production build.
