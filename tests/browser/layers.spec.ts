import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { envelope, part } from '../../src/course/model'
import { readCourse, writeCourse } from '../../src/course/format'
import { template } from '../../src/editor/templates'
import { begin, button } from './flows'

test('Name and lock a layer, save and reload, frame it on a phone and move the unlocked copy', async ({
  page,
}, info) => {
  test.setTimeout(280000)
  const h = template('Palms', 'line')
  for (let i = 0; i < 3; i++)
    h.parts.push({ ...part('decor', 'p' + i, 3, -i * 3), decor: 'palm', height: 2 + i * 0.47 })
  const screen = (file: string) =>
    page.screenshot({ path: info.outputPath(file + '.jpg'), quality: 92 })
  const tap = (name: string) => button(page, name).tap()
  const file = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  const errors = await begin(page)
  await tap('Course Studio')
  await page.locator('input[type=file]').setInputFiles({
    name: 'palms.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await tap(h.name)
  await tap('Layers')
  const search = page.getByRole('searchbox', { name: 'Find on course' })
  await search.fill('palm')
  await search.press('Enter')
  await tap('Select results · 3')
  await page.keyboard.press('Control+g')
  const input = page.getByLabel('Layer name', { exact: true })
  await expect(input).toBeFocused()
  await input.fill('Oasis')
  await screen('name')
  await input.press('Enter')
  await tap('Lock selection')
  await expect(page.locator('.layer-protected')).toContainText('Locked')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Delete')
  const saved = await file()
  expect(saved.parts.length).toBe(7)
  const before = saved.parts.filter((p) => p.layer === 'Oasis')
  expect(before.length).toBe(3)
  expect(before.every((p, i) => p.locked && p.z === h.parts[i + 4].z)).toBe(true)
  await page.reload()
  await tap('Course Studio')
  await tap(h.name)
  await page.setViewportSize({ width: 320, height: 568 })
  await tap('Layers')
  const group = button(page, 'Frame layer · Oasis')
  await group.scrollIntoViewIfNeeded()
  await screen('group320')
  await tap('Hide on plan · Oasis')
  await expect(button(page, 'Show on plan · Oasis')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.edit-surface')).toBeVisible()
  await screen('hidden320')
  expect((await file()).parts).toEqual(saved.parts)
  await tap('3D')
  await screen('inspect320')
  await tap('3D')
  await expect(button(page, 'Show on plan · Oasis')).toBeVisible()
  await group.tap()
  await tap('Properties')
  await expect(page.locator('.layer-protected')).toContainText('3/3')
  await screen('lock320')
  await page.setViewportSize({ width: 568, height: 320 })
  await page.locator('.layer-actions').getByRole('button', { name: 'Unlock selection' }).tap()
  await tap('Set layer')
  await input.fill('Coconut grove')
  await screen('name568')
  await input.press('Enter')
  await page.setViewportSize({ width: 820, height: 1100 })
  await tap('Layers')
  await tap('Select layer · Coconut grove')
  await tap('Duplicate')
  await page.keyboard.press('Shift+ArrowLeft')
  const moved = await file()
  const pieces = moved.parts.filter((p) => p.layer === 'Coconut grove')
  expect(pieces.length).toBe(6)
  expect(pieces.some((p) => p.locked)).toBe(false)
  expect(pieces.at(-1)!.x).toBeCloseTo(pieces[2].x + 0.05, 6)
  await tap('Undo')
  await tap('Undo')
  expect((await file()).parts.length).toBe(7)
  expect(errors).toEqual([])
})
