import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { compile, DECK } from '../../src/course/geometry'
import { soilAt } from '../../src/course/landform'
import { signature } from '../../src/editor/draft'
import { begin, button, strokes } from './flows'

test('Trace an island around the hole, shape a crest and plant directly on the dry ground', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const snap = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 92 })
  const press = (name: string) => button(page, name).tap()
  const save = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), press('Export')])
    return readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  }
  await page.setViewportSize({ width: 1220, height: 820 })
  const problems = await begin(page)
  await press('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  const before = await save()
  await press('Draw area')
  await press('Island')
  await expect(page.getByRole('switch', { name: 'Follow the deck' })).toHaveCount(0)
  await expect(button(page, 'Rails')).toHaveCount(0)
  await press('Surround the course')
  await expect(page.locator('.draw-status')).toContainText('m²')
  await page.getByRole('combobox', { name: 'Terrain' }).selectOption('moss')
  await press('Terrain')
  await page.touchscreen.tap(409, 460)
  await expect(page.locator('.draw-status')).toContainText('1 / 6')
  await snap('crest')
  await press('3D')
  await snap('wrapped')
  await press('Apply')
  await expect(page.locator('.piece-title b')).toHaveText('Island')
  const placed = await save()
  const island = placed.parts.find((p) => p.kind === 'island')!
  expect(island.mount).toBe('moss')
  expect(island.mounds).toHaveLength(1)
  expect(signature(placed)).toEqual(signature(before))
  await press('Undo')
  expect((await save()).parts).toEqual(before.parts)
  await press('Redo')
  await press('Edit outline')
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(page.locator('.editor')).toHaveClass(/mini/)
  await expect(button(page, 'Island')).toHaveAttribute('aria-pressed', 'true')
  await snap('isle320')
  await page.setViewportSize({ width: 1220, height: 820 })
  await press('Apply')
  await press('Paint scenery')
  const dry = page.getByRole('switch', { name: 'Plant on islands only' })
  await expect(dry).toHaveAttribute('aria-checked', 'true')
  await press('Line the course')
  await press('Apply')
  const planted = await save()
  const c = compile(planted)
  const trees = planted.parts.filter((p) => p.kind === 'decor')
  expect(trees.length).toBeGreaterThan(1)
  expect(soilAt(c, 0, -1)).toBeLessThan(-DECK)
  for (const p of trees) expect(p.y).toBeCloseTo(soilAt(c, p.x, p.z)!, 4)
  expect(signature(planted)).toEqual(signature(before))
  await press('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await snap('play')
  expect(problems).toEqual([])
})
