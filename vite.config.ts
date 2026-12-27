import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// GitHub Pages menyajikan aplikasi di /<nama-repo>/. GITHUB_REPOSITORY diisi otomatis oleh GitHub Actions.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]

export default defineConfig({
  base: repo ? `/${repo}/` : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['ikon.svg', 'apple-touch-icon.png'],
      workbox: {
        importScripts: ['klik-notifikasi.js'],
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-wght-*.woff2'],
        // Suara latar disimpan saat pertama dipakai, supaya aplikasi tetap ringan dipasang.
        runtimeCaching: [
          { urlPattern: /\.mp3$/, handler: 'CacheFirst', options: { cacheName: 'suara-latar', expiration: { maxEntries: 8 }, cacheableResponse: { statuses: [200] } } },
        ],
      },
      manifest: {
        name: 'Pomodoro Tracker',
        short_name: 'Pomodoro',
        description: 'Fokus belajar per tugas, terhubung ke tracker 2027.',
        lang: 'id',
        display: 'standalone',
        background_color: '#f3f6f5',
        theme_color: '#1f5a60',
        icons: [
          { src: 'ikon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'ikon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'], env: { TZ: 'Asia/Jakarta' } },
})
