import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    locale: 'en-US',
    viewport: { width: 1366, height: 900 },
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
})
