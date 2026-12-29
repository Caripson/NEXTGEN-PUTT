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
    await quality.getByRole('button', { name: 'Low', exact: true }).click()
    await expect(status).toHaveAttribute('data-engine', 'low')
    await fx.getByRole('button', { name: 'Off', exact: true }).click()
    await expect(status).toHaveAttribute('data-engine', 'off')
    await quality.getByRole('button', { name: 'Medium', exact: true }).click()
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
