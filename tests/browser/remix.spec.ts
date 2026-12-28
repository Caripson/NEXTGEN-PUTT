import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { original } from '../helpers'
import { readCourse } from '../../src/course/format'
import { openOriginals, begin, button, pull, strokes } from './flows'

test('Tablet remix moves the pin, adds a windmill, changes wind, verifies, exports and challenges a friend', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1024, height: 768 })
  const issues = await begin(page)
  const initial = original('krabi')
  const field = async (name: string, value: string) => {
    const edit = page.getByRole('textbox', { name, exact: true })
    await edit.fill(value)
    await edit.press('Enter')
    await expect(edit).toHaveValue(value)
  }
  await button(page, 'Course Studio').tap()
  await openOriginals(page)
  await page
    .locator('.tile')
    .filter({ hasText: 'Last Light' })
    .getByRole('button', { name: 'Remix' })
    .tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  await field('Hole name', 'Lantern League')
  await button(page, 'Cup').tap()
  await page.touchscreen.tap(420, 211)
  await field('X', '0.35')
  await field('Z', '-13.4')
  await field('Level', '0')
  await button(page, 'Gate').tap()
  await page.touchscreen.tap(424, 462)
  await field('X', '0')
  await field('Z', '-3.4')
  await field('Level', '0')
  await field('Speed', '55')
  await button(page, 'Environment').tap()
  await field('Wind', '3.5')
  await button(page, '3D').tap()
  await page.screenshot({ path: info.outputPath('mill.jpg') })
  await button(page, 'AI playtest').tap()
  await page.locator('.fast-cpu').tap()
  await expect(button(page, 'Challenge a friend')).toBeVisible({ timeout: 110000 })
  await button(page, 'Back to Studio').tap()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Undo')).toBeEnabled()
  const download = page.waitForEvent('download')
  await button(page, 'Export').tap()
  const artifact = await download
  const payload = await readFile(await artifact.path(), 'utf8')
  const h = readCourse(payload).holes[0]
  expect(h.parts.find((p) => p.kind === 'cup')?.x).toBe(0.35)
  expect(h.parts.find((p) => p.kind === 'gate')?.speed).toBe(55)
  expect(h.conditions.wind).toBe(3.5)
  expect(h.id).not.toEqual(initial.id)
  expect(original('krabi')).toEqual(initial)
  await button(page, 'Checks').tap()
  await button(page, 'Challenge a friend').tap()
  await expect(page.getByLabel('Difficulty 2')).toHaveValue('human')
  await button(page, 'Start match').tap()
  await expect(page.locator('.course-title b')).toContainText('Lantern League')
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.22)
  await button(page, "I'm ready").tap()
  await expect(page.locator('.player b')).toHaveText('Player 2')
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})
