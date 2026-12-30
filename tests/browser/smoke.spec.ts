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
    // Capture the order at the first DOM commit. A screenshot taken after a
    // locator wait can miss the empty menu on a slow GPU.
    const gl = WebGL2RenderingContext.prototype
    const arrays = gl.drawArrays
    const elements = gl.drawElements
    let presented = false
    const watch = (ctx: WebGL2RenderingContext) => {
      if (!(ctx.canvas instanceof HTMLCanvasElement) || ctx.canvas.id !== 'world') return
      if (ctx.getParameter(ctx.DRAW_FRAMEBUFFER_BINDING)) return
      gl.drawArrays = arrays
      gl.drawElements = elements
      requestAnimationFrame(() => {
        presented = true
      })
    }
    gl.drawArrays = function (...args) {
      arrays.apply(this, args)
      watch(this)
    }
    gl.drawElements = function (...args) {
      elements.apply(this, args)
      watch(this)
    }
    const observer = new MutationObserver(() => {
      if (!document.querySelector('button.quick:enabled')) return
      observer.disconnect()
      Reflect.set(window, 'sceneAtMenu', presented)
    })
    observer.observe(document, { childList: true, subtree: true, attributes: true })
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
  expect(await page.evaluate(() => Reflect.get(window, 'sceneAtMenu'))).toBe(true)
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
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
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

test('Aurora Pass progresses through first draw and links all programs, including offscreen boats', async ({
  page,
}) => {
  test.setTimeout(240000)
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /INVALID_OPERATION|Shader Error/.test(m.text())) issues.push(m.text())
  })
  await page.setViewportSize({ width: 710, height: 440 })
  await page.addInitScript(() => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'low', reduced: true }),
    )
    // Query only after the stage has loaded. A premature LINK_STATUS query
    // forces a synchronous link and masks a stalled parallel compilation.
    const programs = new Map<WebGLProgram, WebGL2RenderingContext>()
    const gl = WebGL2RenderingContext.prototype
    const link = gl.linkProgram
    gl.linkProgram = function (program) {
      programs.set(program, this)
      link.call(this, program)
    }
    let progress = 0
    new MutationObserver(() => {
      const bar = document.querySelector('progress')
      if (bar) progress = Math.max(progress, bar.position)
    }).observe(document, { attributes: true, childList: true, subtree: true })
    Reflect.set(window, 'checkStage', () => {
      let linked = 0
      const failed: string[] = []
      for (const [program, ctx] of programs) {
        if (!ctx.isProgram(program)) continue
        if (ctx.getProgramParameter(program, ctx.LINK_STATUS)) linked++
        else failed.push(ctx.getProgramInfoLog(program) || 'Failed program')
      }
      return { linked, failed, progress }
    })
  })
  await page.goto('./play/?match=aurora-pass', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.setup-go button')).toBeEnabled({ timeout: 180000 })
  await expect(page.locator('.setup')).toContainText('Aurora Pass')
  const result = await page.evaluate(() => Reflect.get(window, 'checkStage')())
  expect(result.progress).toBeGreaterThan(0.8)
  expect(result.linked).toBeGreaterThan(0)
  expect(result.failed).toEqual([])
  expect(issues).toEqual([])
})
