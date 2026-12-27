import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { begin, button } from './flows'

test('Build a U from empty Studio, exchange it and complete it with the real Master worker', async ({
  page,
}, info) => {
  test.setTimeout(420000)
  await page.setViewportSize({ width: 1120, height: 690 })
  const errors = await begin(page)
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'Empty course' }).click()
  const canvas = page.locator('.edit-surface')
  const property = (name: string) => page.getByLabel(name, { exact: true })
  const change = async (name: string, value: string | number) => {
    const target = property(name)
    await target.fill(String(value))
    await target.press('Enter')
  }
  const add = async (name: string, fields: Record<string, number> = {}) => {
    await button(page, name).click()
    await canvas.click({ position: { x: 550, y: 342 }, force: true })
    await expect(page.locator('.piece-title b')).toHaveText(name)
    for (const [k, v] of Object.entries(fields)) await change(k, v)
  }
  await change('Hole name', 'North return')
  await button(page, 'Snap').click()
  await add('Tee pad')
  const x = Number(await property('X').inputValue()),
    z = Number(await property('Z').inputValue())
  await add('Straight', { X: x, Z: z - 3, Length: 2.6 })
  await add('Curve', { X: x, Z: z - 5.6, Length: 8.796, Arc: 180 })
  await button(page, 'Mirror').click()
  await expect(property('Arc')).toHaveValue('-180')
  await button(page, 'Undo').click()
  await expect(property('Arc')).toHaveValue('180')
  await button(page, 'Redo').click()
  await expect(property('Arc')).toHaveValue('-180')
  await button(page, 'Mirror').click()
  await add('Straight', { X: x + 5.6, Z: z - 5.6, Heading: 180, Length: 7.5 })
  await button(page, 'End').click()
  await add('Cup', { X: x + 5.6, Z: z + 1.24 })
  await button(page, 'Fit course').click()
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  const text = await readFile(await file.path(), 'utf8')
  const hole = readCourse(text).holes[0]
  expect(hole.parts.map((p) => p.kind)).toEqual([
    'straight',
    'tee',
    'straight',
    'curve',
    'straight',
    'cup',
  ])
  await page.screenshot({ path: info.outputPath('uturn.jpg'), quality: 90 })
  await button(page, 'Back').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: file.suggestedFilename(),
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    })
  await expect(page.getByRole('status')).toContainText('Imported')
  const copies = page.locator('.tile-open').filter({ hasText: 'North return' })
  await expect(copies).toHaveCount(2)
  await copies.first().click()
  const [copy] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  const imported = readCourse(await readFile(await copy.path(), 'utf8')).holes[0]
  expect(imported.id).not.toBe(hole.id)
  expect(imported.parts).toEqual(hole.parts)
  await button(page, 'AI playtest').click()
  await page.locator('.fast-cpu').click()
  await expect(page.locator('.compact h1')).toHaveText(/In the cup|Hole in one/, { timeout: 130000 })
  await button(page, 'Back to Studio').click()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  await expect(button(page, 'Last shot')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Last shot').click()
  await expect(button(page, 'Last shot')).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Last shot').click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: info.outputPath('verified.jpg'), quality: 90 })
  expect(errors).toEqual([])
})
