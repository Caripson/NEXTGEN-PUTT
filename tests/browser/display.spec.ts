import { test, expect } from '@playwright/test'
import { button, strokes } from './flows'

test.describe('Desktop window', () => {
  test.use({ hasTouch: false, viewport: { width: 1376, height: 800 } })
  test('Full screen follows the same document from the guide to the green', async ({
    page,
    browserName,
  }, info) => {
    // A real fullscreen swap followed by a software WebGL readback can
    // outlast Playwright's ordinary button timeout on older Intel Macs.
    test.setTimeout(520000)
    page.setDefaultTimeout(145000)
    const issues: string[] = []
    page.on('pageerror', (err) => issues.push(err.message))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', muted: true, reduced: true }),
      ),
    )
    await page.goto('./')
    await expect(page.locator('.launch .action')).toBeVisible()
    await expect(page.locator('.install-guide')).toHaveCount(0)
    const capable = await page.evaluate(() => document.fullscreenEnabled)
    const on = button(page, 'Full screen'),
      off = button(page, 'Exit full screen')
    if (!capable) {
      expect(browserName).toBe('webkit')
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      await page.goto('./play/')
      await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 95000 })
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      console.log('Fullscreen API disabled by this engine')
      return
    }
    await expect(on).toBeInViewport()
    await page.screenshot({ path: info.outputPath('desktop-guide.jpg'), quality: 92, timeout: 145000 })
    const full = () => page.evaluate(() => document.fullscreenElement === document.documentElement)
    await on.click()
    await expect.poll(full).toBe(true)
    await expect(off).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.launch .action').click()
    await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 95000 })
    expect(await full()).toBe(true)
    await expect(off).toBeVisible()
    await page.screenshot({ path: info.outputPath('desktop-menu.jpg'), quality: 92, timeout: 145000 })
    await off.click()
    await expect.poll(full).toBe(false)
    await on.click()
    await expect.poll(full).toBe(true)
    await button(page, 'Quick Play').click()
    await expect(strokes(page)).toHaveText('0')
    await expect(off).toBeEnabled()
    await page.screenshot({ path: info.outputPath('desktop-hole.jpg'), quality: 93, timeout: 145000 })
    await page.keyboard.press('Alt+Enter')
    await expect.poll(full).toBe(false)
    await expect(on).toHaveAttribute('aria-pressed', 'false')
    await expect(strokes(page)).toHaveText('0')
    expect(issues).toEqual([])
  })
})

test.describe('Desktop Studio', () => {
  test.use({ hasTouch: false, viewport: { width: 1460, height: 860 } })
  test('Full screen in Studio keeps the same draft through playtest and resize', async ({
    page,
  }, info) => {
    test.setTimeout(360000)
    await page.addInitScript(() =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', muted: true, reduced: true }),
      ),
    )
    await page.goto('./play/?studio=krabi')
    const name = page.locator('.studio-name input')
    await expect(name).toBeVisible({ timeout: 95000 })
    const capable = await page.evaluate(() => document.fullscreenEnabled)
    if (!capable) {
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      return
    }
    const on = button(page, 'Full screen')
    const off = button(page, 'Exit full screen')
    const full = () => page.evaluate(() => document.fullscreenElement === document.documentElement)
    await expect(on).toBeVisible()
    await name.fill('Last Light II')
    await name.blur()
    await on.click()
    await expect.poll(full).toBe(true)
    await expect(off).toBeInViewport()
    await expect(name).toHaveValue('Last Light II')
    await page.screenshot({ path: info.outputPath('desktop-studio.jpg'), quality: 92, timeout: 145000 })
    await page.locator('.playtest').click()
    await expect(strokes(page)).toHaveText('0')
    await expect(off).toBeEnabled()
    await page.keyboard.press('Alt+Enter')
    await expect.poll(full).toBe(false)
    await expect(strokes(page)).toHaveText('0')
    await button(page, 'Back to Studio').click()
    await expect(name).toHaveValue('Last Light II')
    await expect(on).toBeVisible()
  })
})

for (const pad of [true, false]) {
  test(
    pad
      ? 'iPad desktop identity still offers Home Screen help, never fullscreen'
      : 'A phone gets the standalone game manifest and Safari instructions',
    async ({ page, baseURL }, info) => {
      await page.setViewportSize(pad ? { width: 1180, height: 820 } : { width: 390, height: 844 })
      await page.addInitScript((pad) => {
        const ua = pad
          ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'
          : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
        Object.defineProperties(navigator, {
          userAgent: { get: () => ua },
          platform: { get: () => (pad ? 'MacIntel' : 'iPhone') },
          maxTouchPoints: { get: () => 5 },
        })
        // Even if future tablet engines expose the desktop API, do not offer it.
        Object.defineProperty(document, 'fullscreenEnabled', { get: () => true })
        localStorage.setItem('ngputt.preferences.v1', JSON.stringify({ quality: 'low', muted: true }))
      }, pad)
      const base = new URL(baseURL!)
      await page.goto('./')
      const manifest = new URL('site.webmanifest', base)
      await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', manifest.pathname)
      const response = await page.request.get(manifest.href)
      const data = await response.json()
      expect(data.display).toBe('standalone')
      expect(new URL(data.scope, manifest).href).toBe(base.href)
      expect(new URL(data.start_url, manifest).href).toBe(new URL('play/', base).href)
      const help = page.locator('.install-guide')
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      await help.locator('summary').click()
      await expect(help.locator('p')).toContainText('Open as Web App')
      await page.goto(new URL(data.start_url, manifest).href)
      await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 90000 })
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      await button(page, 'Settings').click()
      await help.locator('summary').click()
      await expect(help.locator('p')).toContainText('Safari')
      await help.locator('p').scrollIntoViewIfNeeded()
      await expect(page.locator('.screen-mode')).toHaveCount(0)
      await page.screenshot({ path: info.outputPath('home-screen.jpg'), quality: 92, timeout: 145000 })
      // Simulate the installed shell only. A real iOS installation is a separate manual check.
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'standalone', { get: () => true }),
      )
      await page.goto('./')
      await expect(page.locator('.launch .action')).toBeVisible()
      await expect(page.locator('.install-guide,.screen-mode')).toHaveCount(0)
    },
  )
}
