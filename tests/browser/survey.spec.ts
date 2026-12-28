import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { openOriginals, begin, button } from './flows'

async function save(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}

test('Measure the Krabi gap, orbit, photograph and set the opening angle in a single undo', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  await page.setViewportSize({ width: 1280, height: 720 })
  const errors = await begin(page)
  await tap('Course Studio')
  await openOriginals(page)
  await page
    .locator('.tile')
    .filter({ hasText: 'Last Light' })
    .getByRole('button', { name: 'Remix' })
    .tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  const original = await save(page)
  await tap('Measure course')
  await expect(page.getByRole('img', { name: 'Elevation profile' })).toBeVisible()
  const gap = page.locator('.probe-data span').filter({ hasText: 'Widest gap' }).locator('strong')
  expect(parseFloat(await gap.innerText())).toBeGreaterThan(1)
  await capture('profile')
  await tap('3D')
  await capture('orbit')
  await tap('3D')
  const slider = page.getByRole('slider', { name: 'Move along A to B' })
  await slider.press('End')
  await expect(slider).toHaveValue('1')
  await tap('Measurement point B')
  const u = page.locator('.draw-status span')
  const length = await u.innerText()
  await page.mouse.move(457, 309)
  await page.mouse.down()
  await page.mouse.move(300, 215)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  await expect(u).toHaveText(length)
  await tap('Measure from tee to cup')
  await tap('Ball view')
  await expect(page.locator('.shot-nav')).toBeVisible()
  await tap('View settings')
  await page.getByRole('slider', { name: 'Preview daylight' }).press('End')
  await tap('Show ball')
  await capture('light')
  await tap('View settings')
  const [photo] = await Promise.all([page.waitForEvent('download'), tap('Download photo')])
  const file = await readFile(await photo.path())
  expect(photo.suggestedFilename()).toMatch(/\.png$/)
  expect(file.subarray(1, 4).toString()).toBe('PNG')
  expect(file.length).toBeGreaterThan(12000)
  await photo.saveAs(info.outputPath('frame.png'))
  await tap('Back to profile')
  await tap('Return to editor')
  expect(await save(page)).toEqual(original)
  await tap('View from the tee')
  await page.mouse.move(650, 358)
  await page.mouse.down()
  await page.mouse.move(550, 340, { steps: 4 })
  await page.mouse.up()
  await tap('View settings')
  await tap('Set tee here')
  const modified = await save(page)
  const tee = original.parts.find((p) => p.kind === 'tee')!
  expect(modified.parts.find((p) => p.id === tee.id)?.yaw).toBeCloseTo(tee.yaw + 29, 2)
  await tap('Undo')
  expect((await save(page)).parts).toEqual(original.parts)
  expect(errors).toEqual([])
})

test('Measure and inspect the ball through portrait, landscape and a small tablet', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 375, height: 720 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  if ((await button(page, 'Parts').getAttribute('aria-pressed')) !== 'true') await tap('Parts')
  await tap('Measure course')
  await expect(page.locator('.measuring')).toBeVisible()
  for (const [w, h] of [
    [320, 568],
    [568, 320],
    [820, 1024],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await capture('plan' + w)
    await tap('Ball view')
    await capture('seat' + w)
    await tap('View settings')
    await capture('settings' + w)
    await tap('Close')
    await tap('Back to profile')
  }
  await tap('Return to editor')
  await expect(button(page, 'Undo')).toBeDisabled()
  expect(errors).toEqual([])
})
