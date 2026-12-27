import { test, expect } from '@playwright/test'
import { begin, button, pull, strokes } from './flows'

test('Pages smoke covers paths, fresh load, reload, sound activation, worker and Studio', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300000)
  const requests: string[] = [],
    workers: string[] = []
  await page.addInitScript(() => {
    const root = window as Window & { audioStarted?: boolean }
    if (window.AudioContext) {
      const Native = window.AudioContext
      window.AudioContext = class extends Native {
        constructor(...args: ConstructorParameters<typeof AudioContext>) {
          super(...args)
          const inspect = () => {
            if (this.state === 'running') root.audioStarted = true
          }
          this.addEventListener('statechange', inspect)
          inspect()
        }
      }
    }
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  page.on('worker', (worker) => workers.push(worker.url()))
  const errors = await begin(page)
  expect(requests.filter((u) => u.includes('/holes/')).length).toBe(1)
  expect(requests.some((u) => u.endsWith('/krabi.ngputt.json'))).toBeTruthy()
  expect(await page.evaluate(() => Reflect.get(window, 'audioStarted'))).toBeFalsy()
  await button(page, 'Quick Play').click()
  await expect(strokes(page)).toHaveText('0')
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'audioStarted'))).toBe(true)
  await pull(page, 0.17)
  await expect(strokes(page)).toHaveText('1')
  await page.reload()
  await button(page, 'Continue round').click()
  await expect(page.locator('[data-pull]')).toBeVisible()
  await expect(strokes(page)).toHaveText('1')
  await button(page, 'Pause').click()
  await button(page, 'Main menu').click()
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'First putt' }).click()
  await button(page, 'AI playtest').click()
  await expect(page.locator('.fast-cpu')).toBeVisible()
  await expect(button(page, 'Challenge a friend')).toBeVisible({ timeout: 115000 })
  await button(page, 'Back to Studio').click()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  expect(workers.some((url) => url.includes('worker'))).toBeTruthy()
  for (const url of [...requests, ...workers]) expect(url.startsWith(baseURL!), url).toBe(true)
  expect(errors).toEqual([])
})
