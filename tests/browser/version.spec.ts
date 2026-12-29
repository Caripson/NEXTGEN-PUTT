import { test, expect } from '@playwright/test'
import { button } from './flows'

test('An obsolete entry refreshes once and preserves the original link and player data', async ({
  page,
  baseURL,
  request,
}) => {
  const stamp = new URL('version.json', baseURL)
  const release = await (await request.get(stamp.href)).json()
  expect(release.version).toMatch(/^[a-f0-9]{16}$/)
  const address = new URL('./?course=last%20light&lang=en#play', baseURL)
  // Seed the browser independently before either document is parsed.
  await page.goto(stamp.href)
  await page.evaluate(() => localStorage.setItem('ngputt.test', 'existing'))
  const documents: URL[] = []
  const checks: URL[] = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (url.pathname === stamp.pathname) checks.push(url)
    if (req.isNavigationRequest()) documents.push(url)
  })
  // Serve a stale entry without its old JS. Only the inline recovery
  // code is left, just as when Pages has removed the previous chunks.
  const source = await (await request.get(baseURL!)).text()
  const old = source
    .replace(
      'name="ng-build" content="' + release.version + '"',
      'name="ng-build" content="0000000000000000"',
    )
    .replace(/<script type="module"[^>]*><\/script>/g, '')
  await page.route(
    (url) => url.pathname === address.pathname && !url.searchParams.has('ngv'),
    (r) => r.fulfill({ contentType: 'text/html', body: old }),
  )
  await page.goto(address.href, { waitUntil: 'commit' })
  await expect.poll(() => documents.length).toBe(2)
  await expect(page.locator('.launch .action')).toBeVisible()
  expect(documents[1].searchParams.get('ngv')).toBe(release.version)
  await expect(page).toHaveURL(address.href)
  expect(checks).toHaveLength(1)
  expect(checks[0].searchParams.has('v')).toBe(true)
  expect(await page.evaluate(() => localStorage.getItem('ngputt.test'))).toBe('existing')
})

test('Interaction cancels a late build check before it can replace the guide', async ({ page }) => {
  const request = page.waitForRequest(/\/version\.json\?v=/)
  const cancelled = page.waitForEvent('requestfailed', (req) => req.url().includes('/version.json?'))
  let finish!: () => void
  const release = new Promise<void>((resolve) => {
    finish = resolve
  })
  await page.route(/\/version\.json\?v=/, async (r) => {
    await release
    await r.fulfill({ json: { version: '0000000000000000' } })
  })
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' })
    await request
    await button(page, 'EN · Switch language to Swedish').click()
    await cancelled
  } finally {
    finish()
  }
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await expect(page.locator('.launch .action')).toHaveText('Starta spelet')
})

test('A malformed update cannot redirect or block the game menu', async ({ page, baseURL }) => {
  await page.route(/\/version\.json\?v=/, (r) =>
    r.fulfill({ json: { version: 'https://invalid.invalid/' } }),
  )
  const url = new URL('play/', baseURL).href
  await page.goto(url)
  await expect(button(page, 'Quick Play')).toBeVisible()
  await expect(page).toHaveURL(url)
})
