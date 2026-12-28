import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, pull, strokes } from './flows'

async function save(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}

test('Sculpt a playable green, lift a hill, open a rail, inspect in 3D, play and save', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 92 })
  await page.setViewportSize({ width: 1220, height: 820 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Draw area')
  const apply = button(page, 'Apply')
  const status = page.locator('.draw-status')
  await expect(apply).toBeDisabled()
  await tap('Oval')
  await expect(status).toContainText('20 / 48')
  await tap('Terrain')
  await page.touchscreen.tap(499, 450)
  await expect(page.getByLabel('Height', { exact: true })).toBeVisible()
  await expect(status).toContainText('1 / 6')
  await tap('Hollow')
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('-0.21')
  await tap('Undo')
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue('0.21')
  await shot('crest')
  await tap('Rails')
  await page.locator('.area-trigger').tap()
  await tap('3D')
  await page.mouse.move(440, 430)
  await page.mouse.down()
  await page.mouse.move(562, 361, { steps: 5 })
  await page.mouse.up()
  await shot('orbit')
  await tap('Apply')
  await expect(page.locator('.piece-title b')).toHaveText('Freeform green')
  await tap('Undo')
  await expect(button(page, 'Draw a hole')).toBeVisible()
  await tap('Redo')
  await tap('Edit outline')
  await tap('Round corners')
  await expect(status).toContainText('38 / 48')
  await page.keyboard.press('Escape')
  const result = await save(page)
  expect(validate(result)).toEqual([])
  const shape = result.parts.find((p) => p.kind === 'contour')!
  expect(shape.outline).toHaveLength(20)
  expect(shape.outline!.filter((q) => q.rail)).toHaveLength(19)
  expect(shape.mounds?.[0].height).toBe(0.21)
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await shot('test')
  await pull(page, 0.17)
  await expect(strokes(page)).toHaveText('1')
  await tap('Back to Studio')
  await expect(page.locator('.piece-title b')).toHaveText('Freeform green')
  await tap('Draw area')
  await tap('Sand')
  await expect(page.getByRole('switch', { name: 'Follow the deck' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  for (const [x, y] of [
    [370, 351],
    [462, 352],
    [502, 392],
    [443, 438],
    [390, 431],
  ])
    await page.touchscreen.tap(x, y)
  await tap('Round corners')
  await expect(status).toContainText('10 / 48')
  await shot('bunker')
  await tap('Apply')
  const updated = await save(page)
  expect(updated.parts.find((p) => p.kind === 'sand')?.outline).toHaveLength(10)
  expect(updated.parts.find((p) => p.kind === 'sand')?.drape).toBe(true)
  expect(validate(updated)).toEqual([])
  expect(updated.parts.find((p) => p.kind === 'contour')).toEqual(shape)
  expect(errors).toEqual([])
})

test('Draw an outline on a phone, cancel a drag by rotation and recover freehand history', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Draw area')
  await tap('Area settings')
  const status = page.locator('.draw-status')
  await page.mouse.move(150, 160)
  await page.mouse.down()
  for (const [x, y] of [
    [286, 185],
    [319, 355],
    [260, 608],
    [156, 621],
    [84, 534],
    [66, 363],
    [100, 208],
    [150, 160],
  ])
    await page.mouse.move(x, y, { steps: 5 })
  await page.mouse.up()
  await expect(status).toContainText('m²')
  const before = await status.textContent()
  const guide = page.locator('.edit-surface text').filter({ hasText: /^1$/ })
  await page.mouse.move(
    Number(await guide.getAttribute('x')),
    Number(await guide.getAttribute('y')) - 4,
  )
  await page.mouse.down()
  await page.mouse.move(208, 341, { steps: 3 })
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(page.locator('.editor')).toHaveClass(/mini/)
  await expect(status).toHaveText(before!)
  await page.mouse.up()
  for (const [width, height] of [
    [568, 320],
    [320, 568],
    [844, 390],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Fit course')
    await expect(button(page, 'Apply')).toBeEnabled()
    await page.screenshot({ path: info.outputPath('contour-' + width + '.jpg'), quality: 92 })
  }
  await tap('Undo')
  await expect(button(page, 'Apply')).toBeDisabled()
  await tap('Redo')
  await tap('Apply')
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  expect(errors).toEqual([])
})
