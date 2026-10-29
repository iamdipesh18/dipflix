import { defineConfig, devices } from '@playwright/test'

const PORT = 5199

/**
 * E2E runs against the dev server in mock mode (TMDB answered by MSW fixtures),
 * so it never depends on a TMDB key. Playback flows stream the real library
 * files and therefore need network access.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    autoplayPolicy: 'no-user-gesture-required',
  } as never,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'phone', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 760 }, launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } } },
  ],
  webServer: {
    command: `npx vite build --mode mocks --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
