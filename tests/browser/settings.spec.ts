import { test, expect } from '@playwright/test'
import { begin, button, pull, strokes } from './flows'

test('Graphics changes, audio samples, mute, help, credits and local preferences', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const Native = window.AudioContext
    if (!Native) return
    window.AudioContext = class extends Native {
      override createDynamicsCompressor() {
        const limiter = super.createDynamicsCompressor()
        // Observe only the game mix, without microphone access or any change to system volume.
        const analyser = this.createAnalyser()
        analyser.fftSize = 4096
        limiter.connect(analyser)
        const samples = new Float32Array(analyser.fftSize)
        Reflect.set(window, 'mixPeak', () => {
          analyser.getFloatTimeDomainData(samples)
          return samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
        })
        return limiter
      }
    }
  })
  const errors = await begin(page)
  const peak = () => page.evaluate(() => Reflect.get(window, 'mixPeak')?.() as number | undefined)
  expect(await peak()).toBeUndefined()
  await button(page, 'Settings').tap()
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  for (const name of ['Medium', 'High', 'Auto', 'Low']) {
    await button(page, name).tap()
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByRole('switch', { name: 'Reduce motion' }).tap()
  await button(page, 'Audio').tap()
  await page.getByRole('slider', { name: /Ambience/ }).fill('0')
  await page.getByRole('slider', { name: /Effects/ }).fill('0')
  await expect.poll(peak, { timeout: 10000 }).toBeLessThan(0.00001)
  await page.getByRole('slider', { name: /Ambience/ }).fill('52')
  await page.getByRole('slider', { name: /Effects/ }).fill('86')
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  await page.getByRole('switch', { name: 'Sound' }).tap()
  await expect.poll(peak, { timeout: 10000 }).toBeLessThan(0.00001)
  await page.getByRole('switch', { name: 'Sound' }).tap()
  await button(page, 'How to play').tap()
  await expect(page.locator('.instructions')).toContainText('Escape')
  await button(page, 'Credits').tap()
  await expect(page.locator('.credits-page')).toContainText('Created by Johan Caripson')
  await page.screenshot({ path: info.outputPath('credits.jpg'), quality: 80 })
  await button(page, 'Close').tap()
  await page.reload()
  await button(page, 'Quick Play').tap()
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.preferences.v1')!))
  expect(prefs).toMatchObject({
    quality: 'low',
    ambient: 0.52,
    effects: 0.86,
    muted: false,
    reduced: true,
  })
  await pull(page, 0.2)
  await expect(strokes(page)).toHaveText('1')
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  expect(errors).toEqual([])
})
