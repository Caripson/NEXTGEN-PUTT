/** A secure loopback document served by the test. Load the production module
 * alone so the hardware check never starts the WebGL renderer. */
import assert from 'node:assert/strict'
import type { Browser } from '@playwright/test'
import { build } from 'vite'

export async function loadProbe(browser: Browser) {
  const bundled = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      write: false,
      target: 'es2022',
      minify: false,
      lib: {
        name: 'Weather',
        entry: 'src/render/particles/weather-gpu.ts',
        formats: ['iife'],
      },
    },
  })
  const result = Array.isArray(bundled) ? bundled[0] : bundled
  assert('output' in result && result.output.length === 1 && result.output[0].type === 'chunk')
  const source = result.output[0].code
  const issues: string[] = []
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } })
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text())
  })
  // Use loopback for a secure document, served entirely by the test.
  const url = 'http://127.0.0.1:4187/check'
  await page.route('**/*', (route) =>
    route.request().url() === url
      ? route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,"><title>NEXTGEN PUTT</title>',
        })
      : route.abort(),
  )
  await page.goto(url)
  await page.addScriptTag({ content: source })
  return { page, issues }
}
