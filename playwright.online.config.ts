import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  testDir: 'tests/online',
  testMatch: '**/*.spec.ts',
  timeout: 450000,
  expect: { timeout: 160000 },
  use: { ...base.use, trace: 'off', actionTimeout: 85000 },
  webServer: [
    ...(base.webServer ? [base.webServer as Exclude<typeof base.webServer, unknown[]>] : []),
    {
      command: 'npm run online:dev',
      url: 'http://127.0.0.1:8787/health',
      timeout: 80000,
      reuseExistingServer: !process.env.CI,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
})
