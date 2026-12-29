import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { begin, button } from './flows'

test('Arrange light and wind, review before and after, discard a gesture and commit once', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const slider = (name: string) => page.getByRole('slider', { name, exact: true })
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  const save = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  }
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  const initial = await save()
  await page.keyboard.press('w')
  const panel = page.locator('.sky-panel')
  await expect(panel).toBeVisible()
  await panel.getByRole('combobox', { name: 'HDRI sky' }).selectOption('glow')
  await tap('Aurora')
  await tap('Over here')
  const compass = slider('Light direction')
  const a = await compass.boundingBox()
  await page.mouse.move(a!.x + 0.85 * a!.width, a!.y + a!.height / 2)
  await page.mouse.down()
  await expect(compass).toHaveAttribute('aria-valuenow', /^(89|90|91)$/)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  await expect(compass).toHaveAttribute('aria-valuenow', '0')
  await compass.press('Shift+ArrowLeft')
  await expect(compass).toHaveAttribute('aria-valuenow', '-10')
  await capture('aurora')
  await tap('Compare original')
  await expect(button(page, 'Compare original')).toHaveAttribute('aria-pressed', 'true')
  await capture('original')
  await tap('Compare original')
  await slider('Moon phase').press('Home')
  await panel.locator('select:not([data-sky-map])').selectOption('snow')
  await tap('Wind')
  await tap('Headwind')
  await slider('Wind speed').press('End')
  await slider('Gusts').press('Home')
  await capture('wind')
  await tap('Time')
  await tap('Play a sunset')
  await slider('Preview time').press('End')
  await expect(button(page, 'Run preview')).toBeVisible()
  await capture('clock')
  await tap('Hide settings')
  await expect(panel).toBeHidden()
  const [photo] = await Promise.all([page.waitForEvent('download'), tap('Download preview photo')])
  expect(photo.suggestedFilename()).toMatch(/\.png$/)
  await tap('Apply light and wind')
  const modified = await save()
  expect(modified.conditions).toMatchObject({
    sky: { mode: 'polar', azimuth: -10, phase: 0, panorama: 'glow' },
    wind: 16,
    bearing: -180,
    gust: 0,
    daylight: 0.081,
    cycle: true,
    weather: 'snow',
  })
  expect(modified.parts).toEqual(initial.parts)
  await tap('Undo')
  expect((await save()).conditions).toEqual(initial.conditions)
  await tap('View from the tee')
  await tap('View settings')
  await tap('Light & wind')
  await tap('Meteors')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [820, 1180],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    )
    await capture('panel' + width)
    for (const area of [panel, page.locator('.sky-cap'), page.locator('.sky-scroll')]) {
      const bad = await area.evaluate((e) => {
        const box = e.getBoundingClientRect()
        const controls = Array.from(e.querySelectorAll('button,select,input,[role=slider]'))
        return [
          box.x < -0.5 || box.y < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5
            ? 'offscreen'
            : '',
          e.scrollWidth > e.clientWidth + 1 ? 'overflow' : '',
          ...controls.flatMap((c) => {
            const b = c.getBoundingClientRect()
            return b.width >= 43.9 && b.height >= 43.9 && b.x >= 0 && b.right <= innerWidth + 0.5
              ? []
              : [c.getAttribute('aria-label') || c.textContent || 'small']
          }),
        ].filter(Boolean)
      })
      expect(bad, 'panel width ' + width).toEqual([])
    }
    await tap('Wind')
    await capture('flow' + width)
    await tap('Light')
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.shot-nav')).toBeVisible()
  await tap('Back to profile')
  await tap('Return to editor')
  expect((await save()).conditions).toEqual(initial.conditions)
  expect(issues).toEqual([])
})
