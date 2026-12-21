/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative URLs, resolved against the page's <base href>: the same build serves
  // the site root or a proxy's prefix (src/lib/basePath.ts).
  base: './',
  resolve: {
    // shadcn/ui convention; mirrored in tsconfig.app.json "paths".
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    host: true,
    port: 8080,
    // Fail instead of silently moving to another port: compose publishes exactly 8080
    strictPort: true,
    proxy: {
      // Forward API calls to the Go backend inside the same container
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
