/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  build: {
    // Lightning CSS currently chokes on the generated @fontsource CSS on Windows.
    // Keep production builds deterministic without Lightning CSS parsing font CSS.
    cssMinify: false,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: { name: 'Virtual Lab', short_name: 'Virtual Lab', theme_color: '#1F2A4D', background_color: '#E3E8E2', display: 'standalone', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,woff,svg}'], maximumFileSizeToCacheInBytes: 6_000_000 },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
