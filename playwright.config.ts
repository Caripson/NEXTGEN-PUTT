import { consentKey, allStorage, introCookie } from './src/storage/consent'
import { defineConfig } from '@playwright/test'
const port = 4187
const root = process.env.BASE_PATH ?? '/'
const baseURL = process.env.GAME_URL ?? 'http://127.0.0.1:' + port + root
const site = new URL(baseURL)
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 45000 },
  retries: 0,
  reporter: 'list',
  use: {
    baseURL,
    // Returning-player fixtures cover persistent matches, settings and replays.
    // privacy.spec starts with a genuinely empty profile and exercises the choices.
    storageState: {
      cookies: [
        {
          name: introCookie,
          value: '1',
          domain: site.hostname,
          path: site.pathname,
          secure: site.protocol === 'https:',
          httpOnly: false,
          expires: -1,
          sameSite: 'Lax',
        },
      ],
      origins: [
        {
          origin: site.origin,
          localStorage: [{ name: consentKey, value: JSON.stringify(allStorage) }],
        },
      ],
    },
    actionTimeout: 42000,
    locale: 'en-GB',
    hasTouch: true,
    viewport: { width: 840, height: 550 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: {
          channel: process.env.CHROME_CHANNEL,
          executablePath: process.env.CHROMIUM_BIN,
          args: process.env.SOFTWARE_GL
            ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
            : [],
        },
      },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.GAME_URL
    ? undefined
    : {
        command: 'npm run preview -- --port ' + port + ' --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
      },
})
