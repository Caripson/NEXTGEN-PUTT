import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button } from './flows'

async function save(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}
const handles = (page: Page) => page.locator('.edit-surface path[data-edge]')
async function centre(page: Page, id: string) {
  const marker = page.locator('.edit-surface path[data-edge="' + id + '"]')
  await expect(marker).toHaveCount(1)
  // Wait for the drawn handle, not just the resized CSS canvas. On a
  // software renderer the observer and the new projection can be a frame apart.
  await expect(marker).toBeInViewport({ ratio: 0.99 })
  return marker.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const x = box.x + box.width * 0.5,
      y = box.y + box.height * 0.5
    if (
      Math.min(box.width, box.height) < 43.9 ||
      !document.elementFromPoint(x, y)?.matches('.edit-surface')
    )
      throw Error('Grip is too small or covered')
    return { x, y }
  })
}

test('Drag the lane itself, keep the far edge and joins, undo one edit and abandon a phone resize', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1280, height: 800 })
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await tap('Templates')
  await page.locator('.tile').filter({ hasText: 'The corner' }).tap()
  const original = await save(page)
  await tap('Layers')
  await tap('Locate Straight 2')
  await tap('Properties')
  await expect(handles(page)).toHaveCount(4)
  const scale = page.locator('.edit-surface text').filter({ hasText: /^\d+ c?m$/ })
  await expect(scale).toHaveCount(1)
  await tap('Grid')
  await expect(scale).toHaveCount(0)
  await tap('Grid')
  await expect(scale).toHaveCount(1)
  const { x, y } = await centre(page, 'length-end')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - 38, { steps: 5 })
  await expect(handles(page)).toHaveCount(1)
  await expect(scale).toHaveCount(0)
  await expect(page.locator('.edit-surface text').filter({ hasText: /\d+\.\d{2} m/ })).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('lane.jpg'), quality: 92 })
  await page.mouse.up()
  const extended = await save(page)
  expect(extended.parts[1].length).toBeGreaterThan(original.parts[1].length!)
  expect(extended.parts[1].z).toEqual(original.parts[1].z)
  expect(extended.parts[4].z).toBeLessThan(original.parts[4].z)
  expect(validate(extended)).toEqual([])
  // The committed lane already has all the shaders it needs. Count real
  // WebGL links on undo and redo. Driver timing on CI varies too much to
  // put an absolute time limit on the rebuild itself.
  await page.evaluate(() => {
    const stats = { programs: 0 }
    Object.assign(window, { editPrograms: stats })
    const create = WebGL2RenderingContext.prototype.createProgram
    WebGL2RenderingContext.prototype.createProgram = function () {
      stats.programs++
      return create.call(this)
    }
  })
  await tap('Undo')
  await expect(button(page, 'Undo')).toBeDisabled()
  await tap('Redo')
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
  })
  expect(await page.evaluate(() => Reflect.get(window, 'editPrograms').programs)).toBeLessThan(4)
  const left = await centre(page, 'width-start')
  await page.mouse.move(left.x, left.y)
  await page.mouse.down()
  await page.mouse.move(left.x - 42, left.y, { steps: 4 })
  await page.mouse.up()
  const wide = await save(page)
  const p = wide.parts[1]
  expect(p.width).toBeGreaterThan(original.parts[1].width!)
  expect(p.x + p.width! * 0.5).toBeCloseTo(original.parts[1].width! * 0.5, 6)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(
    () => document.querySelector('.edit-surface')?.getBoundingClientRect().width === 390,
  )
  const side = await centre(page, 'width-end')
  await page.screenshot({ path: info.outputPath('mobile.jpg'), quality: 92 })
  await page.mouse.move(side.x, side.y)
  await page.mouse.down()
  await page.mouse.move(side.x - 20, side.y, { steps: 4 })
  await expect(handles(page)).toHaveCount(1)
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(handles(page)).not.toHaveCount(1)
  await page.mouse.up()
  await page.setViewportSize({ width: 1280, height: 800 })
  expect((await save(page)).parts).toEqual(wide.parts)
  await tap('Undo')
  expect((await save(page)).parts).toEqual(extended.parts)
  expect(issues).toEqual([])
})
