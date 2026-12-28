// Builds the Shreeva PWA manifest and Workbox rules in one place.
// vite.config.js imports this file so PWA behavior stays easy to review.
export function createPwaConfig() {
  return {
    // Prompt users before a waiting worker replaces the app.
    registerType: 'prompt',
    // Generate an update-capable service worker for production builds.
    injectRegister: 'auto',
    manifest: {
      // Full install name.
      name: 'Shreeva',
      // Name used by the installed-app launcher.
      short_name: 'Shreeva',
      // Description shown in install surfaces.
    description: 'Giving up is not an option!',
      // Stable PWA identity.
        id: '/',
        // Installed-app navigation scope.
        scope: '/',
      // Open the protected app entry point when the installed app launches.
      start_url: '/app/dashboard',
      // Removes browser UI around the app.
      display: 'standalone',
      // Status-bar and launch background color.
      theme_color: '#100628',
      // Launch background color.
      background_color: '#210f4a',
      // App-store-like category hints.
      categories: ['health', 'fitness', 'lifestyle', 'productivity'],
      icons: [
        {
          // 192px regular icon.
          src: '/icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          // 512px regular icon.
          src: '/icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          // 512px icon with safe padding for masks.
          src: '/icons/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      importScripts: ['/push-handler.js'],
      // Precache the app shell and static build assets.
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
      // WHY: API responses can contain private account data and must never enter a cache.
      navigateFallback: '/index.html',
      // WHY: navigation handlers must not turn /api paths into SPA pages.
      navigateFallbackDenylist: [/^\/api\//],
      runtimeCaching: [
        {
          // WHY: private API and photo requests are network-only.
          urlPattern: /^\/api\/.*$/,
          handler: 'NetworkOnly',
          method: 'GET',
        },
        {
          // WHY: private API writes must never be cached or retried as cache reads.
          urlPattern: /^\/api\/.*$/,
          handler: 'NetworkOnly',
          method: 'POST',
        },
        {
          urlPattern: /^\/api\/.*$/,
          // WHY: updates carry user-specific data and must always reach the server.
          handler: 'NetworkOnly',
          method: 'PUT',
        },
        {
          urlPattern: /^\/api\/.*$/,
          // WHY: partial updates can contain private fields and are never cached.
          handler: 'NetworkOnly',
          method: 'PATCH',
        },
        {
          urlPattern: /^\/api\/.*$/,
          // WHY: deletes must remain server actions, not cached responses.
          handler: 'NetworkOnly',
          method: 'DELETE',
        },
      ],
      // Do not cache cross-origin font responses unless they are part of the build.
      cacheId: 'sheeva',
    },
  }
}
