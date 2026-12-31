import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { FrameSample } from '../../src/render/intervals'
import { begin, button, pull, strokes } from './flows'

test('Graphics changes, audio samples, mute, help, credits and local preferences', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const localClips = new Set<string>()
  page.on('response', (r) => {
    if (r.url().includes('/sound/') && r.ok()) localClips.add(r.url().split('/').pop()!)
  })
  await page.addInitScript(() => {
    const Native = window.AudioContext
    if (!Native) return
    window.AudioContext = class extends Native {
      override createBufferSource() {
        const node = super.createBufferSource()
        const go = node.start.bind(node)
        node.start = (...args) => {
          if (node.buffer && node.buffer.duration > 30)
            Reflect.set(window, 'longestPlaying', node.buffer.duration)
          go(...args)
        }
        return node
      }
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
  expect([...localClips]).toHaveLength(0)
  await button(page, 'Settings').tap()
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  for (const name of ['Medium', 'High', 'Auto', 'Low']) {
    await button(page, name).tap()
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByRole('switch', { name: 'Reduce motion' }).tap()
  await button(page, 'Audio').tap()
  const crowd = page.getByRole('switch', { name: 'Crowd cheers' })
  await expect(crowd).toHaveAttribute('aria-checked', 'true')
  await crowd.tap()
  await expect(crowd).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('slider', { name: /Ambience/ }).fill('0')
  await page.getByRole('slider', { name: /Effects/ }).fill('0')
  const track = page.getByRole('combobox', { name: 'Soundtrack' })
  const music = page.getByRole('slider', { name: /Music/ })
  await music.fill('35')
  for (const [key, duration] of [
    ['first-flight', 57.6],
    ['morning-rye', 48],
    ['red-boathouse', 55],
    ['tidelines', 48],
    ['night-crossing', 68.57],
    ['stone-and-sky', 86.15],
  ] as const) {
    await track.selectOption(key)
    await expect.poll(() => localClips.has(key + '.mp3'), { timeout: 30000 }).toBe(true)
    await expect
      .poll(() => page.evaluate(() => Reflect.get(window, 'longestPlaying') as number | undefined), {
        timeout: 30000,
      })
      .toBeCloseTo(duration, 0)
    await expect.poll(peak, { timeout: 16000 }).toBeGreaterThan(0.0001)
  }
  await page.screenshot({ path: info.outputPath('sound.jpg'), quality: 90 })
  expect(localClips.has('green.wav')).toBe(true)
  await music.fill('0')
  await expect.poll(peak, { timeout: 10000 }).toBeLessThan(0.00001)
  await page.getByRole('slider', { name: /Ambience/ }).fill('52')
  await page.getByRole('slider', { name: /Effects/ }).fill('86')
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  await page.getByRole('switch', { name: 'Sound' }).tap()
  await expect.poll(peak, { timeout: 10000 }).toBeLessThan(0.00001)
  await page.getByRole('switch', { name: 'Sound' }).tap()
  await button(page, 'How to play').tap()
  const topics = page.locator('.instructions')
  await expect(topics.locator('details[open] summary')).toHaveText('Aim and putt')
  await topics.locator('summary', { hasText: 'Play online' }).tap()
  await expect(topics.locator('details[open] p')).toContainText('scorecard')
  await topics.locator('summary', { hasText: 'Keyboard' }).tap()
  await expect(topics.locator('.key-guide')).toBeVisible()
  await expect(topics).toContainText('Escape')
  await button(page, 'Credits').tap()
  await expect(page.locator('.credits-page')).toContainText('Created by Johan Caripson')
  const credits = page.locator('.credits-page')
  await expect(credits).toContainText('GNU GPL version 3')
  await expect(credits.getByRole('link', { name: 'GPLv3' })).toHaveAttribute(
    'href',
    /\/NEXTGEN-PUTT\/blob\/(main|[a-f0-9]{40})\/LICENSE$/,
  )
  await expect(credits.getByRole('link', { name: 'Source code' })).toHaveAttribute(
    'href',
    /\/NEXTGEN-PUTT\/tree\/(main|[a-f0-9]{40})$/,
  )
  await page.screenshot({ path: info.outputPath('credits.jpg'), quality: 80 })
  await page.setViewportSize({ width: 568, height: 272 })
  const tabs = page.locator('.settings-panel .tabs')
  await expect(tabs.locator('button')).toHaveCount(5)
  await expect
    .poll(() =>
      tabs.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
      ),
    )
    .toBe(true)
  await button(page, 'Close').tap()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await button(page, 'Quick Play').tap()
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.preferences.v1')!))
  expect(prefs).toMatchObject({
    quality: 'low',
    ambient: 0.52,
    music: 0,
    soundtrack: 'stone-and-sky',
    effects: 0.86,
    cheer: false,
    muted: false,
    reduced: true,
  })
  await button(page, 'Pause').tap()
  await button(page, 'Settings').tap()
  const meter = page.getByRole('switch', { name: 'Measure frame times' })
  await expect(meter).toHaveAttribute('aria-checked', 'false')
  await meter.tap()
  await button(page, 'Close').tap()
  await button(page, 'Resume').tap()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.2)
  await expect(strokes(page)).toHaveText('1')
  await expect.poll(peak, { timeout: 10000 }).toBeGreaterThan(0.0001)
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await button(page, 'Pause').tap()
  await button(page, 'Settings').tap()
  const stats = page.locator('.frame-report output')
  await expect(stats).toContainText('fps')
  await stats.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('measurement.jpg'), quality: 88 })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Export frame times').tap(),
  ])
  const report = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(report.format).toBe('ngputt.frame-intervals')
  expect(report.n).toBeGreaterThan(1)
  expect(report.n).toBeLessThanOrEqual(1800)
  expect(report.frames).toHaveLength(report.n)
  expect(report.frames.some((f: FrameSample) => f.phase === 'moving')).toBe(true)
  expect(report.frames[0]).toMatchObject({
    place: 'krabi',
    quality: 'low',
    viewportWidth: 390,
    viewportHeight: 844,
  })
  expect(report.worst).toBeGreaterThanOrEqual(report.p95)
  await button(page, 'Reset measurement').tap()
  await expect(stats).toHaveCount(0)
  await meter.tap()
  await expect(meter).toHaveAttribute('aria-checked', 'false')
  expect(errors).toEqual([])
})
