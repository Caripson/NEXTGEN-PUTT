import { test, expect, type Page } from '@playwright/test'
import { button, strokes } from './flows'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
  locale: 'sv-SE',
})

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
  await page.goto('./')
  await expect(button(page, 'Snabbspel')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await checkControls(page, 'Home')
  await page.screenshot({ path: info.outputPath('start.jpg'), scale: 'css' })
  await button(page, 'Snabbspel').tap()
  await expect(button(page, 'Slå')).toBeVisible()
  await button(page, 'Sikta höger').tap()
  await expect(page.locator('.angle')).toHaveText('0.2°')
  await page.setViewportSize({ width: 844, height: 390 })
  await button(page, 'Återställ vy').tap()
  await checkControls(page, 'Play')
  await page.getByLabel('Kraft', { exact: true }).fill('155')
  await button(page, 'Slå').tap()
  await expect(strokes(page)).toHaveText('1')
  await expect(button(page, 'Slå')).toBeVisible()
  await button(page, 'Paus').tap()
  await button(page, 'Huvudmeny').tap()
  await page.setViewportSize({ width: 390, height: 844 })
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
  await page.getByLabel('Kraft', { exact: true }).fill('467')
  await page.screenshot({ path: info.outputPath('playtest.jpg'), scale: 'css' })
  await button(page, 'Slå').tap()
  await expect(button(page, 'Spela igen')).toBeVisible()
  await button(page, 'Tillbaka till editorn').tap()
  await expect(page.locator('.proof-tag')).toContainText('Verifierad')
  await button(page, 'Tillbaka').tap()
  await button(page, 'Mina banor').tap()
  await expect(page.locator('.tile').filter({ hasText: 'Verifierad' })).toHaveCount(1)
  await checkControls(page, 'My holes')
  expect(issues).toEqual([])
})
