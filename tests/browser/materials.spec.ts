import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { compile, patchAt } from '../../src/course/geometry'
import { begin, button, strokes } from './flows'

test('Paint across two decks, vary the stroke, isolate the lower deck, erase and retry on mobile', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 1280, height: 800 })
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const save = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  }
  const snap = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 92 })
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  const original = await save()
  await tap('Paint scenery')
  await tap('Surfaces')
  const apply = button(page, 'Apply')
  const status = page.locator('.draw-status')
  await expect(apply).toBeDisabled()
  await tap('Slow grass')
  await page.mouse.move(473, 534)
  await page.mouse.down()
  await page.mouse.move(527, 368, { steps: 5 })
  await page.mouse.move(463, 258, { steps: 4 })
  await snap('stroke')
  await page.mouse.up()
  await expect(apply).toBeEnabled()
  await expect(status).toContainText('+2')
  await snap('grass')
  await tap('Wood')
  await tap('Update last stroke')
  await tap('3D')
  await snap('wood')
  await tap('Apply')
  const h = await save()
  const layers = h.parts.filter((p) => p.kind === 'inlay')
  expect(layers.length).toBe(2)
  expect(layers.every((p) => p.outline && p.drape && p.surface === 'wood')).toBeTruthy()
  const c = compile(h)
  expect(new Set([...c.coatings.values()].map((q) => q.id)).size).toBe(2)
  for (const p of layers) expect(patchAt(c, p.x, 0, p.z)?.id).toBe(p.id)
  await tap('Undo')
  expect((await save()).parts).toEqual(original.parts)
  await tap('Redo')
  await page.keyboard.press('Shift+P')
  await page.getByLabel('Paint on', { exact: true }).selectOption({ index: 1 })
  await snap('isolate')
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(button(page, 'Brush settings')).toBeVisible()
  await expect
    .poll(() =>
      page.locator('.material-pans button').evaluateAll((buttons) => {
        const limit = document.querySelector('.draw-status')!.getBoundingClientRect().top
        return (
          buttons.length === 6 &&
          buttons.every((b) => {
            const r = b.getBoundingClientRect()
            return Math.min(r.width, r.height) >= 44 && r.bottom <= limit
          })
        )
      }),
    )
    .toBe(true)
  await snap('phone')
  await tap('Brush settings')
  await tap('Erase surface')
  await page.touchscreen.tap(159, 216)
  await expect(apply).toBeEnabled()
  await snap('erased')
  await tap('Undo')
  await expect(apply).toBeDisabled()
  await tap('Cancel')
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await snap('play')
  expect(issues).toEqual([])
})
