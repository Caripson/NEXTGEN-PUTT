import { expect, type Page } from '@playwright/test'

export async function begin(page: Page) {
  const issues: string[] = []
  page.on('pageerror', (e) => {
    issues.push(e.message)
    console.error('Page error', e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() >= 400) issues.push(r.status() + ' ' + r.url())
  })
  await page.addInitScript(() => {
    if (location.protocol === 'about:') return
    if (!localStorage.getItem('ngputt.preferences.v1')) {
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', language: 'en', autoReplay: false }),
      )
    }
  })
  await page.goto('./play/', { waitUntil: 'domcontentloaded', timeout: 65000 })
  await expect(page.getByRole('button', { name: 'Quick Play' })).toBeVisible({ timeout: 60000 })
  return issues
}
export async function pull(page: Page, power: number, release = true) {
  const grip = page.locator('[data-ball-pull]')
  await expect(grip).toBeVisible()
  // Obtain the position after a real hit test and Playwright's stability
  // check. A menu glide or camera reset may still move a visible element.
  await grip.click({ trial: true })
  const box = await grip.boundingBox()
  if (!box) throw new Error('No power control')
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  const reach = await page.locator('.grip-scale').evaluate((e) => (e as HTMLElement).offsetHeight)
  await page.mouse.move(x, y + 9 + (reach - 9) * power ** (1 / 1.39), { steps: 3 })
  if (release) await page.mouse.up()
}
export async function touchPull(page: Page, power: number) {
  const grip = page.locator('[data-ball-pull]')
  await expect(grip).toBeVisible()
  // Obtain the position after a real hit test and Playwright's stability
  // check. A menu glide or camera reset may still move a visible element.
  await grip.click({ trial: true })
  const box = await grip.boundingBox()
  if (!box) throw new Error('No power control')
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2

  const cdp = await page.context().newCDPSession(page)
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', clientY: number) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y: clientY }],
    })
  }
  await touch('touchStart', y)
  const reach = await page.locator('.grip-scale').evaluate((e) => (e as HTMLElement).offsetHeight)
  const to = y + 9 + (reach - 9) * power ** (1 / 1.39)
  await touch('touchMove', to)
  await touch('touchEnd', to)
  await cdp.detach()
}
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
// Scope navigation to the gallery while IndexedDB opens.
export const openOriginals = (page: Page) =>
  page.locator('.library-tabs').getByRole('button', { name: 'Original holes', exact: true }).tap()
export const strokes = (page: Page) => page.getByTestId('strokes')
