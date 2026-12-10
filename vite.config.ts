/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Electron loads dist/index.html from file://, where `crossorigin` on the
// stylesheet/module tags makes Chromium block them (page renders unstyled).
// Same-origin assets do not need it, so drop it from the built HTML.
const stripCrossorigin = {
  name: 'strip-crossorigin',
  enforce: 'post' as const,
  transformIndexHtml(html: string) {
    return html.replace(/ crossorigin(?=[\s>])/g, '')
  },
}

// Content-Security-Policy for the built app (security review F2). Build only: the dev
// server needs inline scripts for React refresh and HMR.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ')

const contentSecurityPolicy = {
  name: 'content-security-policy',
  apply: 'build' as const,
  enforce: 'post' as const,
  transformIndexHtml(html: string) {
    return html.replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`)
  },
}

export default defineConfig({
  base: './',
  build: {
    // Lightning CSS currently chokes on the generated @fontsource CSS on Windows.
    // Keep production builds deterministic without Lightning CSS parsing font CSS.
    cssMinify: false,
  },
  plugins: [
    react(),
    stripCrossorigin,
    contentSecurityPolicy,
    VitePWA({
      registerType: 'autoUpdate',
      manifest: { name: 'Virtual Lab', short_name: 'Virtual Lab', theme_color: '#1F2A4D', background_color: '#E3E8E2', display: 'standalone', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,woff,svg}'], maximumFileSizeToCacheInBytes: 6_000_000 },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
