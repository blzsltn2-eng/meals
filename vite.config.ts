import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // Everything the app needs is stored on the first visit, so it works offline.
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png}'],
        // The barcode reader is 1 MB, so it's only stored once you scan something.
        runtimeCaching: [{
          urlPattern: /\.wasm$/, handler: 'CacheFirst',
          options: { cacheName: 'barcode-reader', expiration: { maxEntries: 1 } },
        }],
      },
      manifest: {
        lang: 'hu',
        name: 'Étrend és edzés',
        short_name: 'Étrend',
        description: 'Étrendtervezés és edzésnapló. Minden adat a készülékeden marad.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0f1412',
        theme_color: '#0f1412',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Relative asset paths, so the build also works in a sub-folder such as
  // https://<name>.github.io/<repo>/
  base: './',
  server: {
    // Wait until a file is completely written before reloading it; otherwise a
    // half-written file can be cached and leave the page blank.
    watch: { awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 } },
  },
})
