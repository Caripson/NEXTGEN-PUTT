import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { begin, button, pull, strokes } from './flows'

test('If storage is unavailable edits remain in memory and can be exported', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.setViewportSize({ width: 1060, height: 690 })
  await page.addInitScript(() => {
    for (const key of ['localStorage', 'indexedDB']) {
      Object.defineProperty(window, key, {
        get() {
          throw new DOMException('Storage blocked', 'SecurityError')
        },
      })
    }
  })
  await page.goto('./play/', { waitUntil: 'domcontentloaded' })
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('export your work')
  await alert.click()
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'First putt' }).click()
  const name = page.getByLabel('Hole name')
  await name.fill('Memory course')
  await name.press('Enter')
  await button(page, 'Back').click()
  await page.locator('.tile-open').filter({ hasText: 'Memory course' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  const exported = readCourse(await readFile(await download.path(), 'utf8'))
  expect(exported.holes[0].name).toBe('Memory course')
  expect(errors).toEqual([])
})

test('Clear recovery message and a functioning retry when WebGL 2 is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('tried')) return
    sessionStorage.setItem('tried', '1')
    const native = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(native, {
      apply(target, self, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, self, args)
      },
    })
  })
  await page.goto('./play/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.splash')).toContainText('WebGL 2')
  await button(page, 'Retry').click()
  await expect(button(page, 'Quick Play')).toBeVisible()
})

test('Background during charge cancels and pauses. A restored rendering context allows play', async ({
  page,
}) => {
  const errors = await begin(page)
  await button(page, 'Quick Play').click()
  await pull(page, 0.55, false)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.mouse.up()
  await button(page, 'Resume').click()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.41, false)
  // Losing the backing store resets GL unpack state too. A synthetic DOM event does not.
  const supported = await page.locator('#world').evaluate((canvas) => {
    const ext = (canvas as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if (!ext) return false
    Reflect.set(window, 'restoreTestContext', () => ext.restoreContext())
    ext.loseContext()
    return true
  })
  expect(supported).toBe(true)
  await expect(page.locator('.splash')).toContainText('WebGL 2')
  await page.mouse.up()
  await page.evaluate(() => Reflect.get(window, 'restoreTestContext')())
  await button(page, 'Resume').click()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.14)
  await expect(strokes(page)).toHaveText('1')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  // A second interruption can deliver a premature restore signal while capability
  // queries still return null. The app must keep a usable Retry button and journal.
  await page.locator('#world').evaluate((node) => {
    const canvas = node as HTMLCanvasElement
    const gl = canvas.getContext('webgl2')!
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    Object.defineProperty(gl, 'getShaderPrecisionFormat', { configurable: true, value: () => null })
    canvas.dispatchEvent(new Event('webglcontextrestored'))
  })
  await expect(page.locator('.splash')).toContainText('Play is paused')
  await button(page, 'Retry').click()
  await button(page, 'Continue round').click()
  await expect(strokes(page)).toHaveText('1')
  expect(errors).toEqual([])
})

test('An interrupted journal write recovers the good IndexedDB snapshot and usable controls', async ({
  page,
}) => {
  const errors = await begin(page)
  await button(page, 'Quick Play').click()
  await pull(page, 0.17)
  await expect(strokes(page)).toHaveText('1')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  const before = await page.locator('.hole-numbers').innerText()
  await button(page, 'Pause').click()
  await page.evaluate(async () => {
    // Complete a readonly transaction after the application's pending write.
    const request = indexedDB.open('nextgen-putt')
    await new Promise<void>((resolve, reject) => {
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const r = db.transaction('matches').objectStore('matches').get('quick')
        r.onsuccess = () => {
          db.close()
          if (r.result?.round?.seats?.[0]?.strokes === 1) resolve()
          else reject(Error('Missing IndexedDB checkpoint'))
        }
      }
    })
    const key = 'ngputt.match.v1.quick'
    const broken = JSON.parse(localStorage.getItem(key)!)
    broken.when += 100
    broken.round.seats[0].ball.q = []
    localStorage.setItem(key, JSON.stringify(broken))
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ quality: 'low', controls: 'broken', sensitivity: -1, ambient: 'noise' }),
    )
  })
  await page.reload()
  await page.getByRole('alert').click()
  await button(page, 'Continue round').click()
  await expect(strokes(page)).toHaveText('1')
  expect(await page.locator('.hole-numbers').innerText()).toBe(before)
  const angle = await page.locator('.angle').innerText()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.angle')).not.toHaveText(angle)
  expect(parseFloat(await page.locator('.angle').innerText())).toBeGreaterThan(parseFloat(angle))
  await pull(page, 0.12)
  await expect(strokes(page)).toHaveText('2')
  expect(errors).toEqual([])
})
