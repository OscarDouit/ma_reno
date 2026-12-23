/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Outils PDF : rangés dans assets/pdf/, hors du cache de départ (audit passe 4, Q48). */
const PDF = /node_modules\/(@pdf-lib|pdf-lib|pdfjs-dist|jspdf|svg2pdf\.js|html2canvas|canvg|dompurify)\/[^?]*$/;

export default defineConfig({
  build: {
    target: 'es2022', sourcemap: true,
    rolldownOptions: {
      output: {
        // outils communs de la construction à part : sans cela, les outils PDF changeraient de nom à chaque mise en ligne,
        // et une application encore ouverte dans son ancienne version ne les trouverait plus
        codeSplitting: { includeDependenciesRecursively: false, groups: [{ name: 'commun', test: /rolldown[\\/]runtime|vite[\\/]preload-helper|commonjsHelpers/ }] },
        chunkFileNames: (c) => `assets/${c.moduleIds.some((id) => PDF.test(id)) ? 'pdf/' : ''}[name]-[hash].js`,
        assetFileNames: (a) => `assets/${a.names.some((n) => n.startsWith('pdf.worker')) ? 'pdf/' : ''}[name]-[hash][extname]`,
      },
    },
  },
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
      workbox: {
        // actif dès la première visite : un outil PDF utilisé ce jour-là est gardé
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mjs}'],
        // les outils PDF (1 Mo compressé) ne sont gardés qu'au premier usage ; la 3D reste dans le cache de départ
        globIgnores: ['assets/pdf/**'],
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/pdf/'),
          handler: 'CacheFirst',
          // ignoreVary : une copie gardée par la page (outils-pdf.ts) vaut celle du service worker
          options: { cacheName: 'mareno-pdf', matchOptions: { ignoreVary: true }, expiration: { maxEntries: 24 }, cacheableResponse: { statuses: [200] } },
        }],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
});
