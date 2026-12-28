import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, strokes } from './flows'

test('Draw and reshape a whole hole on a phone, rotate, undo, export and play it', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Draw a hole')
  const apply = button(page, 'Apply')
  const pins = page.locator('.edit-surface text').filter({ hasText: /^\d+$/ })
  await expect(apply).toBeDisabled()
  await page.touchscreen.tap(111, 535)
  await expect(pins).toHaveCount(1)
  await page.touchscreen.tap(111, 237)
  await expect(apply).toBeEnabled()
  await page.touchscreen.tap(279, 237)
  await page.touchscreen.tap(279, 520)
  await expect(pins).toHaveCount(4)
  const status = page.locator('.draw-status')
  await expect(status).toContainText('7 parts')
  // WebKit's computed text box is local to the SVG glyph. These guide
  // coordinates are the actual CSS-pixel projection on the edit surface.
  const y = async () => Number(await pins.last().getAttribute('y')) - 4
  const x = Number(await pins.last().getAttribute('x'))
  const prev = await y()
  await page.mouse.move(x, prev)
  await page.mouse.down()
  await page.mouse.move(x, prev - 57, { steps: 5 })
  await page.mouse.up()
  await expect.poll(y).toBeLessThan(prev - 47)
  await expect(pins).toHaveCount(4)
  await tap('Undo')
  await expect.poll(y).toBeCloseTo(prev, 1)
  await tap('Path settings')
  await page.getByRole('switch', { name: 'Round green' }).tap()
  await expect(status).toContainText('8 parts')
  await tap('Split leg')
  await expect(pins).toHaveCount(5)
  await tap('Undo')
  await expect(pins).toHaveCount(4)
  await page.getByLabel('Level', { exact: true }).fill('0.2')
  await page.getByLabel('Level', { exact: true }).press('Enter')
  await tap('Path settings')
  await expect(status).toHaveAttribute('data-issue', 'false')
  await page.screenshot({ path: info.outputPath('sketch.jpg'), quality: 91 })
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Fit course')
    await expect
      .poll(() =>
        pins.evaluateAll((nodes) =>
          nodes.every((el) => {
            return document
              .elementFromPoint(Number(el.getAttribute('x')), Number(el.getAttribute('y')) - 4)
              ?.classList.contains('edit-surface')
          }),
        ),
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath('draw-' + width + '.jpg'), quality: 90 })
  }
  await tap('Apply')
  await expect(page.locator('.piece-title b')).toHaveText('Cup')
  await tap('Undo')
  await expect(button(page, 'Draw a hole')).toBeVisible()
  await tap('Redo')
  await expect(button(page, 'Add a route')).toBeVisible()
  await tap('Add a route')
  await page.touchscreen.tap(260, 230)
  await page.keyboard.press('Escape')
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(h.parts.filter((p) => p.kind === 'cup')).toHaveLength(1)
  expect(h.parts.find((p) => p.kind === 'cup')?.y).toBe(0.2)
  expect(h.parts.filter((p) => p.kind === 'curve')).toHaveLength(2)
  expect(h.parts.filter((p) => p.kind === 'green')).toHaveLength(1)
  expect(validate(h)).toEqual([])
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await tap('Back to Studio')
  await expect(page.locator('.piece-title b')).toHaveText('Cup')
  expect(errors).toEqual([])
})
