import { test, expect, chromium } from '@playwright/test'
import { button } from './flows'

test('Weather follows quality, device loss and reduced motion without losing the playable ball', async ({
  browserName,
  baseURL,
  page: original,
}, info) => {
  test.setTimeout(460000)
  // Explicit SwiftShader only in a local, disposable test profile.
  // Never change graphics flags or request a fallback adapter in production.
  const native =
    browserName === 'chromium' &&
    process.env.SOFTWARE_GL === '1' &&
    ['localhost', '127.0.0.1'].includes(new URL(baseURL!).hostname)
  const browser = native
    ? await chromium.launch({
        executablePath: process.env.CHROMIUM_BIN,
        args: [
          '--enable-unsafe-webgpu',
          '--use-angle=swiftshader',
          '--use-webgpu-adapter=swiftshader',
          '--enable-unsafe-swiftshader',
        ],
      })
    : undefined
  const page = browser
    ? await browser.newPage({
        baseURL,
        locale: 'en-GB',
        hasTouch: true,
        storageState: await original.context().storageState(),
      })
    : original
  const issues: string[] = []
  try {
    page.setDefaultTimeout(85000)
    await page.setViewportSize({ width: 698, height: 438 })
    page.on('pageerror', (err) => issues.push(err.message))
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    await page.addInitScript((native) => {
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({
          quality: 'medium',
          particles: 'webgpu',
          language: 'en',
          muted: true,
          reduced: false,
        }),
      )
      if (!native) {
        Object.defineProperty(navigator, 'gpu', { configurable: true, value: undefined })
        return
      }
      // Observe real kernel dispatches through the public WebGPU methods.
      // The player build contains no test API.
      const data = { computed: 0, ready: false, drop: () => {} }
      Object.assign(window, { observation: data })
      const get = GPUAdapter.prototype.requestDevice
      GPUAdapter.prototype.requestDevice = async function (...args) {
        const device = await get.apply(this, args)
        data.drop = () => device.destroy()
        return device
      }
      const map = GPUBuffer.prototype.mapAsync
      GPUBuffer.prototype.mapAsync = async function (...args) {
        await map.apply(this, args)
        if (this.label.startsWith('Transfer ')) {
          data.computed++
          data.ready = true
        }
      }
    }, !!native)
    await page.goto('./play/', { waitUntil: 'domcontentloaded' })
    const status = page.locator('.display-options [data-engine]')
    const config = async () => {
      await button(page, 'Settings').click()
      await page.locator('.display-options summary').click()
      await expect(status).toBeVisible()
    }
    if (native) {
      await page.waitForFunction(() => Reflect.get(window, 'observation')?.ready, null, {
        timeout: 150000,
      })
      await page.evaluate(() => Reflect.get(window, 'observation').drop())
    }
    await config()
    await expect(status).toHaveAttribute('data-engine', native ? 'lost' : 'unavailable')
    const quality = page.locator('[data-choice="quality"]')
    const fx = page.locator('[data-choice="particles"]')
    const raster = page.locator('.active-raster')
    await expect(raster).toHaveText(/Medium · \d+ × \d+ · HDRI 2K$/)
    // Resolution changes affect the 3D buffer even when the menu is
    // still. They must not change HDRI nor trigger another GPU request.
    const resolution = page.locator('[data-choice="resolution"]')
    await page.locator('#world').evaluate((canvas) => {
      const changes: string[] = []
      const observer = new MutationObserver((rows) => {
        for (const row of rows) changes.push(row.attributeName!)
      })
      observer.observe(canvas, { attributeFilter: ['width', 'height'] })
      Object.assign(window, { rasterCheck: { observer, changes } })
    })
    await resolution.getByRole('button', { name: '70%' }).click()
    await expect(raster).toHaveText(/Medium · 488 × 306 · HDRI 2K$/)
    const changes = await page.evaluate(() => {
      const { observer, changes } = Reflect.get(window, 'rasterCheck')
      observer.disconnect()
      return changes
    })
    expect(changes.sort()).toEqual(['height', 'width'])
    await expect(status).toHaveAttribute('data-engine', native ? 'lost' : 'unavailable')
    await resolution.getByRole('button', { name: '100%' }).click()
    await expect(raster).toHaveText(/Medium · 698 × 438 · HDRI 2K$/)
    await quality.getByRole('button', { name: 'Low', exact: true }).click()
    await expect(status).toHaveAttribute('data-engine', 'low')
    await expect(raster).toHaveText(/Low · \d+ × \d+ · HDRI 2K$/)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [698, 438],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(raster).toContainText(`${Math.floor(width * 0.83)} × ${Math.floor(height * 0.83)}`)
      if (width <= 390) {
        const tabs = await page.locator('.settings-panel .tabs button').evaluateAll((buttons) =>
          buttons.map((b) => {
            const { x, y, width, height } = b.getBoundingClientRect()
            return {
              y,
              fits:
                x >= 0 &&
                x + width <= innerWidth &&
                height >= 44 &&
                width >= 44 &&
                b.scrollWidth <= b.clientWidth,
            }
          }),
        )
        expect(tabs).toHaveLength(5)
        expect(tabs.every((t) => t.fits)).toBe(true)
        expect(tabs.map((t) => t.y)).toEqual([tabs[0].y, tabs[0].y, tabs[0].y, tabs[4].y, tabs[4].y])
        expect(tabs[4].y).toBeGreaterThan(tabs[0].y)
      }
      expect(
        await page.locator('.display-options').evaluate((node) =>
          Array.from(node.querySelectorAll('button')).every((button) => {
            const box = button.getBoundingClientRect()
            return box.width >= 44 && box.height >= 44 && box.right <= innerWidth && box.left >= 0
          }),
        ),
      ).toBe(true)
    }
    await fx.getByRole('button', { name: 'Off', exact: true }).click()
    await expect(status).toHaveAttribute('data-engine', 'off')
    await quality.getByRole('button', { name: 'Medium', exact: true }).click()
    await expect(raster).toHaveText(/Medium · \d+ × \d+ · HDRI 2K$/)
    await fx.getByRole('button', { name: 'WebGL', exact: true }).click()
    await expect(status).toHaveAttribute('data-engine', 'webgl')
    const reduce = page.getByRole('switch', { name: 'Reduce motion', exact: true })
    await reduce.click()
    await expect(status).toHaveAttribute('data-engine', 'off')
    await reduce.click()
    await expect(status).toHaveAttribute('data-engine', 'webgl')
    await status.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('display-options.jpg'), quality: 90 })
    await button(page, 'Close').click()
    await button(page, 'Quick Play').click()
    await expect(page.locator('[data-ball-pull]')).toBeVisible()
    expect(issues).toEqual([])
  } finally {
    await browser?.close()
  }
})

test('Auto sheds effects without a course rebuild. A low graphics restart still opens the same saved shot', async ({
  page,
}) => {
  test.setTimeout(300000)
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  await page.setViewportSize({ width: 698, height: 438 })
  await page.addInitScript(() => {
    if (!localStorage.getItem('ngputt.preferences.v1'))
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({
          quality: 'auto',
          language: 'en',
          controls: 'set',
          muted: true,
          particles: 'webgl',
          tips: false,
          reduced: false,
          autoReplay: false,
        }),
      )
    // A steady 30 Hz cap should preserve full resolution for the entire putt.
    // Tick four 120 Hz physics steps per frame, even on a slow software GPU.
    // Then inject a sustained burst of long frames after the ball settles.
    const schedule = requestAnimationFrame.bind(window)
    const probe = {
      time: performance.now(),
      previous: -1,
      long: 0,
      programs: 0,
      gap: 0,
      readAt: 0,
      afterGap: '',
    }
    Object.assign(window, { pressureCheck: probe })
    window.requestAnimationFrame = (fn) =>
      schedule((now) => {
        if (now !== probe.previous) {
          probe.previous = now
          probe.time += probe.gap || (probe.long > 0 ? 135 : 1000 / 30)
          if (probe.gap) {
            probe.gap = 0
            probe.readAt = 5
          }
          if (probe.readAt && --probe.readAt === 0)
            probe.afterGap = document.querySelector('[aria-label="Distance"]')?.textContent ?? ''
          if (probe.long > 0) probe.long--
        }
        fn(probe.time)
      })
    const create = WebGL2RenderingContext.prototype.createProgram
    WebGL2RenderingContext.prototype.createProgram = function () {
      probe.programs++
      return create.call(this)
    }
  })
  await page.goto('./play/', { waitUntil: 'domcontentloaded' })
  await button(page, 'Quick Play').click()
  const power = page.locator('.dial input')
  await power.fill('280')
  const distance = page.locator('[aria-label="Distance"]')
  const tee = await distance.innerText()
  // A single frozen frame after release must not skip the first metre.
  const strike = button(page, 'Putt')
  await strike.evaluate(async (el) => {
    for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame)
    el.addEventListener(
      'click',
      () => {
        Reflect.get(window, 'pressureCheck').gap = 1622
      },
      { once: true },
    )
  })
  await strike.click()
  await expect(page.getByTestId('strokes')).toHaveText('1')
  await expect(power).toBeVisible({ timeout: 120000 })
  const lie = await distance.innerText()
  const afterGap = await page.evaluate(() => Reflect.get(window, 'pressureCheck').afterGap as string)
  const travelled = parseFloat(tee) - parseFloat(afterGap)
  expect(travelled).toBeGreaterThan(0)
  expect(travelled).toBeLessThan(0.65)
  expect(lie).not.toBe(tee)
  const step = await page.evaluate(async () => {
    const probe = Reflect.get(window, 'pressureCheck') as { programs: number; long: number }
    const wait = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame)
    }
    const width = () => document.querySelector<HTMLCanvasElement>('#world')!.width
    await wait(6)
    const programs = probe.programs,
      before = width()
    probe.long = 7
    await wait(12)
    return { programs: probe.programs - programs, before, after: width() }
  })
  expect(step.before).toBe(698)
  expect(step.after).toBe(Math.floor(698 * 0.76))
  // Edge resolve may need a new program. A rebuild used to delete and
  // recompile dozens of surface, lighting and prop programs in one frame.
  expect(step.programs).toBeLessThan(5)
  await expect(page.getByTestId('strokes')).toHaveText('1')
  await page
    .locator('#world')
    .evaluate((el) => el.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
  await button(page, 'Restart on Low graphics').click()
  await button(page, 'Settings').click()
  await expect(button(page, 'Low')).toHaveAttribute('aria-pressed', 'true')
  expect(new URL(page.url()).searchParams.has('graphics')).toBe(false)
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.preferences.v1')!).quality),
  ).toBe('auto')
  await button(page, 'Close').click()
  await button(page, 'Continue round').click()
  await expect(page.getByTestId('strokes')).toHaveText('1')
  await expect(power).toBeVisible()
  await expect(distance).toHaveText(lie)
  expect(issues).toEqual([])
})

test('The affected ANGLE Metal profile plays with the WebGL weather field and never opens a second device', async ({
  page,
}) => {
  test.setTimeout(240000)
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text())
  })
  await page.setViewportSize({ width: 714, height: 436 })
  await page.addInitScript(() => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality: 'medium',
        language: 'en',
        particles: 'webgpu',
        resolution: '70',
        reduced: false,
        muted: true,
        controls: 'set',
        autoReplay: false,
        tips: false,
      }),
    )
    const seen = { requests: 0 }
    Object.assign(window, { adapterGuard: seen })
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: {
        requestAdapter: async () => {
          seen.requests++
          return null
        },
      },
    })
    // Reproduce only the renderer string. Keep the actual rendering, shader,
    // settings and shot path of this browser, with no affected hardware.
    const proto = WebGL2RenderingContext.prototype
    const read = proto.getParameter
    const ext = proto.getExtension
    proto.getParameter = function (id) {
      if (id === 0x9246)
        return 'ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon R9 M390, Unspecified Version)'
      return read.call(this, id)
    }
    proto.getExtension = new Proxy(ext, {
      apply(target, self, args) {
        return args[0] === 'WEBGL_debug_renderer_info'
          ? { UNMASKED_RENDERER_WEBGL: 0x9246, UNMASKED_VENDOR_WEBGL: 0x9245 }
          : Reflect.apply(target, self, args)
      },
    })
  })
  await page.goto('./play/', { waitUntil: 'domcontentloaded' })
  await button(page, 'Settings').click()
  await page.locator('.display-options summary').click()
  await expect(page.locator('.display-options [data-engine]')).toHaveAttribute('data-engine', 'single')
  await expect(button(page, 'WebGPU')).toBeDisabled()
  await expect(page.locator('.active-raster')).toHaveText(/Medium · 499 × 305 · HDRI 2K$/)
  await button(page, 'Close').click()
  await button(page, 'Quick Play').click()
  await page.locator('.dial input').fill('320')
  await button(page, 'Putt').click()
  await expect(page.getByTestId('strokes')).toHaveText('1')
  await expect(page.locator('.dial input')).toBeVisible({ timeout: 120000 })
  expect(await page.evaluate(() => Reflect.get(window, 'adapterGuard')?.requests)).toBe(0)
  expect(issues).toEqual([])
})
