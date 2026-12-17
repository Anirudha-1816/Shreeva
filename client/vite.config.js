import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, loadEnv } from 'vite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const clientDirectory = dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const clientEnv = loadEnv(mode, clientDirectory, '')
  const serverEnv = loadEnv(mode, resolve(clientDirectory, '../server'), '')
  const apiTarget = clientEnv.VITE_API_PROXY_TARGET
    || `http://127.0.0.1:${serverEnv.PORT || 5000}`

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'SHEEVA',
          short_name: 'SHEEVA',
          description: 'Manage Your Life. Master Your Habits. Level Up Yourself.',
          theme_color: '#0A0A0B',
          background_color: '#0A0A0B',
          display: 'standalone',
          scope: '/',
          start_url: '/',
          icons: [
            {
              src: '/icons.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const modulePath = id.replace(/\\/g, '/')
            if (modulePath.includes('/node_modules/react-dom/')
              || modulePath.includes('/node_modules/react/')
              || modulePath.includes('/node_modules/scheduler/')) {
              return 'react-vendor'
            }
            if (modulePath.includes('/node_modules/react-router')
              || modulePath.includes('/node_modules/@remix-run/')) {
              return 'router-vendor'
            }
            if (modulePath.includes('/node_modules/@tanstack/react-query/')) {
              return 'query-vendor'
            }
          },
        },
      },
    },
  }
})