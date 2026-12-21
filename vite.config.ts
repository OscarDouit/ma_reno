/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: { target: 'es2022', sourcemap: true },
  define: { __BUILD__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || new Date().toISOString().slice(0, 16)) },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Ma Réno',
        short_name: 'Ma Réno',
        description: 'Piloter sa rénovation : plan, 3D, réseaux, planning et budget.',
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        background_color: '#f4f1ea',
        theme_color: '#16171b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//], globPatterns: ['**/*.{js,css,html,svg,png,woff2,mjs}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
    }),
  ],
});
