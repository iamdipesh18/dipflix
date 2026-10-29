/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { localMedia } from './vite-plugins/localMedia'
import { siteFiles } from './vite-plugins/siteFiles'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      react(),
      tailwindcss(),
      localMedia(env.MEDIA_DIR),
      siteFiles(env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      target: 'es2022',
      // hls.js is lazy-loaded on the watch page only.
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            query: ['@tanstack/react-query', 'zod/mini', 'zustand'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      include: ['src/**/*.test.{ts,tsx}'],
      // Tests always run against the MSW fixtures, even when .env.local has a real key.
      env: { VITE_USE_MOCKS: 'true', VITE_TMDB_API_KEY: '' },
    },
  }
})
