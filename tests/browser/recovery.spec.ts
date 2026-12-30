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

test('A stalled course offers a one-launch Low retry and remembers the intended hole', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Keep the first request pending without creating a real failed HTTP
    // response on navigation. Let the reload fetch the real course.
    if (new URL(location.href).searchParams.has('graphics')) return
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'auto', reduced: true }),
    )
    const fetch = window.fetch
    window.fetch = function (url, options) {
      if (String(url).includes('vik.ngputt.json')) return new Promise<Response>(() => {})
      return fetch.call(window, url, options)
    }
  })
  await page.goto('./play/?match=vik', { waitUntil: 'domcontentloaded' })
  await button(page, 'Restart on Low graphics').click()
  await expect(page.locator('.setup-go button')).toBeEnabled({ timeout: 115000 })
  await expect(page.locator('.setup')).toContainText('Black Sand')
  expect(new URL(page.url()).searchParams.has('graphics')).toBe(false)
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.preferences.v1')!).quality),
  ).toBe('auto')
})

test('A driver that never signals parallel shader completion still reaches setup', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'low', reduced: true }),
    )
    // Only withhold the optional, non-blocking status flag. The browser
    // still compiles, links and draws every real program.
    const gl = WebGL2RenderingContext.prototype
    const query = gl.getProgramParameter,
      extension = gl.getExtension
    const status = 0x91b1
    gl.getExtension = new Proxy(extension, {
      apply(target, self, args) {
        const found = Reflect.apply(target, self, args)
        return args[0] === 'KHR_parallel_shader_compile'
          ? (found ?? { COMPLETION_STATUS_KHR: status })
          : found
      },
    })
    gl.getProgramParameter = function (program, key) {
      if (key !== status) return query.call(this, program, key)
      Reflect.set(window, 'checkedProgram', true)
      return false
    }
  })
  await page.goto('./play/?match=vik', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.setup-go button')).toBeEnabled({ timeout: 130000 })
  await expect(page.locator('.setup')).toContainText('Black Sand')
  expect(await page.evaluate(() => Reflect.get(window, 'checkedProgram'))).toBe(true)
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
