import { test, expect, type Page } from '@playwright/test'
import { defaults, envelope, part, type Hole } from '../../src/course/model'
import { writeCourse } from '../../src/course/format'
import { begin, button } from './flows'

/** Inspect the pixels on Studio's transparent overlay. The tee disc and the
 * flag must be drawn on the canvas AND reachable past the live HTML controls. */
async function markers(page: Page) {
  return page.locator('.edit-surface').evaluate(async (canvas: HTMLCanvasElement) => {
    // Let the post-rotation viewport and camera reach the overlay before sampling.
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    const { width, height } = canvas
    const ratio = width / canvas.clientWidth
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
    const result = { white: 0, red: 0, covered: 0, tee: [0, 0] }
    const white = (i: number) => data[i] === 255 && data[i + 1] === 248 && data[i + 2] === 228
    const r = Math.round(ratio * 4) * 4
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 255) continue
      const x = (((i / 4) % width) + 0.5) / ratio
      const y = (Math.floor(i / 4 / width) + 0.5) / ratio
      if (white(i)) {
        result.white++
        if ([i - r, i + r, i - width * r, i + width * r].every(white)) result.tee = [x, y]
      } else if (data[i] === 255 && data[i + 1] === 89 && data[i + 2] === 72) result.red++
      else continue
      if (document.elementFromPoint(x, y) !== canvas) result.covered++
    }
    return result
  })
}

test('A 128 m import fits between the phone panels with both markers exposed to touch', async ({
  page,
}, info) => {
  const issues = await begin(page)
  const h: Hole = {
    name: 'North lane',
    id: 'north',
    revision: 1,
    par: 5,
    conditions: defaults('tylosand'),
    parts: [
      ...Array.from({ length: 8 }, (_, i) => ({
        ...part('straight', 'mat' + i, 0, 64 - i * 16),
        length: 16,
      })),
      part('tee', 'start', 0, 63),
      part('cup', 'end', 0, -63),
    ],
  }
  await page.setViewportSize({ width: 320, height: 568 })
  await button(page, 'Course Studio').tap()
  await page.locator('input[type=file]').setInputFiles({
    name: 'long.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await button(page, h.name).tap()
  await button(page, 'Snap').tap()
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    for (const mode of ['edit', 'inspect']) {
      if (mode === 'inspect') await button(page, '3D').tap()
      await button(page, 'Fit course').tap()
      await expect
        .poll(
          async () => {
            const { white, red, covered } = await markers(page)
            return white > 120 && red > 12 && !covered
          },
          { message: mode + ' ' + width + '×' + height, timeout: 5000 },
        )
        .toBe(true)
      if (width === 320) await page.screenshot({ path: info.outputPath(mode + '.jpg'), quality: 88 })
    }
    await button(page, '3D').tap()
  }
  const {
    tee: [x, y],
  } = await markers(page)
  expect(x).toBeGreaterThan(0)
  expect(y).toBeGreaterThan(0)
  await page.touchscreen.tap(x, y)
  await button(page, 'Properties').tap()
  await expect(page.locator('.piece-title')).toContainText('Tee pad')
  expect(issues).toEqual([])
})
