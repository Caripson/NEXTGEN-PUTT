import { test, expect } from '@playwright/test'
import { introCookie } from '../../src/storage/consent'
import { button } from './flows'

test.use({ storageState: { cookies: [], origins: [] } })

test('Only show First Flight once after opting into settings. Keep the cookie scoped and clear it on revocation', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(290000)
  const marker = async () => (await context.cookies(baseURL)).find((c) => c.name === introCookie)
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/intro/')) requests.push(req.url())
  })
  // Exercise explicit skip *before* a first decoded frame. A separate touch
  // test plays the movie, then taps Skip in Credits. Staying in one task here
  // keeps a slow WebGL driver from consuming the skip window between actions.
  const enterAndSkip = async () => {
    const launch = page.locator('.launch .action')
    await expect(launch).toBeVisible()
    const label = await launch.evaluate((button) => {
      if (!(button instanceof HTMLAnchorElement)) throw Error('Missing launch link')
      button.click()
      const skip = document.querySelector<HTMLButtonElement>('dialog[open] .film-skip')
      skip?.click()
      return skip?.getAttribute('aria-label')
    })
    expect(label).toBe('Skip intro')
    await expect(page.locator('.first-flight')).toHaveCount(0)
  }
  await page.setViewportSize({ width: 1100, height: 690 })
  await page.goto('./')
  await page.locator('.privacy-prompt:visible .privacy-actions button').last().click()
  expect(await marker()).toBeUndefined()
  await enterAndSkip()
  await expect.poll(marker).toMatchObject({
    name: introCookie,
    value: '1',
    sameSite: 'Lax',
    path: new URL(baseURL!).pathname,
    secure: new URL(baseURL!).protocol === 'https:',
  })
  const stamp = await marker()
  expect(stamp!.expires).toBeGreaterThan(Date.now() / 1000)
  expect(stamp!.expires).toBeLessThan(Date.now() / 1000 + 366 * 86400)
  const quick = button(page, 'Quick Play')
  await expect(quick).toBeVisible({ timeout: 95000 })
  const first = requests.length
  await page.goto('./')
  await page.locator('.launch .action').click()
  await expect(quick).toBeVisible({ timeout: 95000 })
  await expect(page.locator('.first-flight')).toHaveCount(0)
  expect(requests).toHaveLength(first)
  await page.goto('./')
  await page.locator('.privacy-entry.at-welcome').click()
  const dialog = page.locator('.storage-dialog')
  await dialog.getByRole('checkbox', { name: 'My settings' }).uncheck()
  await dialog.getByRole('button', { name: 'Save choices' }).click()
  await expect.poll(marker).toBeUndefined()
  await enterAndSkip()
  expect(await marker()).toBeUndefined()
  // Accepting in the game after seeing the movie must also work.
  await expect(quick).toBeVisible({ timeout: 95000 })
  await page.locator('.privacy-entry:visible').click()
  await dialog.getByRole('checkbox', { name: 'My settings' }).check()
  await dialog.getByRole('button', { name: 'Save choices' }).click()
  await expect.poll(marker).toMatchObject({ name: introCookie, value: '1' })
})
