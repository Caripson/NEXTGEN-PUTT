import { test, expect, type Page } from '@playwright/test'
import { button, strokes } from './flows'

test.use({
  viewport: { width: 390, height: 844 },
  // Playwright's GTK mobile viewport stays at its initial CSS size after a
  // rotation. On Linux WebKit resize a touch viewport at the same DPR instead.
  // The separate landscape launch below keeps native mobile emulation enabled.
  isMobile: async ({ browserName }, use) => {
    await use(browserName !== 'webkit' || process.platform !== 'linux')
  },
  hasTouch: true,
  deviceScaleFactor: 3,
  locale: 'sv-SE',
})

async function checkViewport(page: Page, width: number, height: number, dpr: number) {
  await expect
    .poll(() => page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]))
    .toEqual([width, height, dpr])
}

async function checkControls(page: Page, spot: string) {
  const sizes = await page.evaluate(() => {
    const errors: string[] = []
    for (const button of document.querySelectorAll<HTMLElement>(
      'button:not(:disabled), select, input:not([type=hidden]):not([type=file])',
    )) {
      const { width: w, height: h } = button.getBoundingClientRect()
      if (w > 0 && h > 0 && (w < 43.95 || h < 43.95)) {
        errors.push(
          (button.getAttribute('aria-label') || button.innerText || button.className) +
            ' ' +
            Math.round(w) +
            '×' +
            Math.round(h),
        )
      }
    }
    return errors
  })
  expect.soft(sizes, spot).toEqual([])
}

test('Swedish touch phone at 3× density rotates, putts, saves a draft and completes a test', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  await page.addInitScript(() => {
    if (!localStorage.getItem('ngputt.preferences.v1'))
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', controls: 'set', autoReplay: false }),
      )
  })
  await page.goto('./play/')
  await expect(button(page, 'Snabbspel')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await checkViewport(page, 390, 844, 3)
  await checkControls(page, 'Home')
  await page.screenshot({ path: info.outputPath('start.jpg'), scale: 'css' })
  await button(page, 'Snabbspel').tap()
  await expect(button(page, 'Slå')).toBeVisible()
  await button(page, 'Sikta höger').tap()
  await expect(page.locator('.angle')).toHaveText('0,2°')
  await page.setViewportSize({ width: 844, height: 390 })
  await checkViewport(page, 844, 390, 3)
  await button(page, 'Återställ vy').tap()
  await checkControls(page, 'Play')
  await page.screenshot({ path: info.outputPath('landscape.jpg'), scale: 'css' })
  const power = page.getByRole('slider', { name: 'Kraft' })
  await power.fill('155')
  await button(page, 'Kraft +').tap()
  await button(page, 'Kraft +').tap()
  await button(page, 'Kraft −').tap()
  await expect(power).toHaveValue('156')
  await expect(power).toHaveAttribute('aria-valuetext', '15,6%')
  await expect(page.locator('.dial')).toContainText('15,6%')
  await button(page, 'Slå').tap()
  await expect(strokes(page)).toHaveText('1')
  await expect(button(page, 'Slå')).toBeVisible()
  await expect(power).toHaveValue('156')
  await button(page, 'Paus').tap()
  await button(page, 'Huvudmeny').tap()
  await page.setViewportSize({ width: 390, height: 844 })
  await checkViewport(page, 390, 844, 3)
  await button(page, 'Bygg bana').tap()
  await expect(button(page, 'Mallar')).toBeVisible()
  await checkControls(page, 'Templates')
  await page.locator('.tile').filter({ hasText: 'Första putten' }).tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  await checkControls(page, 'Studio')
  await button(page, 'Miljö').tap()
  await checkControls(page, 'Environment')
  await page.screenshot({ path: info.outputPath('studio.jpg'), scale: 'css' })
  await button(page, 'Provspela').tap()
  await expect(power).toHaveValue('480')
  await power.fill('467')
  await expect(page.locator('.dial')).toContainText('46,7%')
  await page.screenshot({ path: info.outputPath('playtest.jpg'), scale: 'css' })
  await button(page, 'Slå').tap()
  await expect(button(page, 'Spela igen')).toBeVisible()
  await button(page, 'Tillbaka till editorn').tap()
  await expect(page.locator('.proof-tag')).toContainText('Verifierad')
  await page.setViewportSize({ width: 320, height: 568 })
  await checkViewport(page, 320, 568, 3)
  const trace = button(page, 'Senaste slaget')
  await expect(trace).toBeInViewport({ ratio: 1 })
  await expect(button(page, '3D')).toBeInViewport({ ratio: 1 })
  await expect(trace).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('studio-return.jpg'), scale: 'css' })
  await trace.tap()
  await expect(trace).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Tillbaka').tap()
  await button(page, 'Mina banor').tap()
  await expect(page.locator('.tile').filter({ hasText: 'Verifierad' })).toHaveCount(1)
  await checkControls(page, 'My holes')
  expect(issues).toEqual([])
})

test('A second person can replace the computer without adding a third seat', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./play/')
  await button(page, 'Lokal match').tap()
  const second = page.locator('.seat').nth(1)
  const type = second.getByRole('combobox')
  await expect(type).toBeInViewport({ ratio: 1 })
  await expect(second.locator('.seat-kind > span')).toContainText('Dator')
  await checkControls(page, 'Local match')
  await type.selectOption({ label: 'Person' })
  await expect(second.getByRole('textbox')).toHaveValue('Spelare 2')
  await expect(page.locator('.seat')).toHaveCount(2)
  await expect(button(page, 'Starta match')).toBeEnabled()
})

test.describe('Tablet in landscape', () => {
  test.use({
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
    isMobile: true,
  })

  test('Mobile touch camera, aim and putt from a fresh landscape launch', async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', controls: 'set', autoReplay: false }),
      ),
    )
    await page.goto('./play/')
    await button(page, 'Snabbspel').tap()
    await checkViewport(page, 1180, 820, 2)
    const camera = button(page, 'Byt kamera')
    await button(page, 'Sikta vänster').tap()
    for (const title of ['Översikt', 'Uppifrån', 'Slagvy']) {
      await camera.tap()
      await expect(camera).toHaveAttribute('title', title)
      await expect(page.locator('.angle')).toHaveText('-0,2°')
      await expect(strokes(page)).toHaveText('0')
    }
    await button(page, 'Återställ vy').tap()
    await expect(page.locator('.angle')).toHaveText('0,0°')
    await page.getByLabel('Kraft', { exact: true }).fill('155')
    await checkControls(page, 'Tablet')
    // Let the glide down from the overhead camera finish before capturing the HUD.
    await page.waitForTimeout(1100)
    await page.screenshot({ path: info.outputPath('tablet.jpg'), scale: 'css' })
    await button(page, 'Slå').tap()
    await expect(button(page, 'Slå')).toBeVisible()
    await expect(strokes(page)).toHaveText('1')
    expect(errors).toEqual([])
  })
})
