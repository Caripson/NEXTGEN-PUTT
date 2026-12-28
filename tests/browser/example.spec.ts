import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { compile } from '../../src/course/geometry'
import { completesCourse } from '../../src/editor/draft'
import { button } from './flows'

test('Extend the game with one exported hole and one new piece of scenery', async ({ page }, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.setViewportSize({ width: 1180, height: 820 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'low', autoReplay: false, reduced: true }),
    ),
  )

  const original = readCourse(await readFile('docs/examples/min-bana.ngputt.json', 'utf8')).holes[0]
  await page.goto('./#bonus')
  const article = page.locator('#bonus article').filter({ hasText: original.name })
  await article.scrollIntoViewIfNeeded()
  await article.locator('img').evaluate((img) => (img as HTMLImageElement).decode())
  await article.getByRole('link', { name: 'Edit · ' + original.name }).tap()
  await expect(page.locator('.studio-name input')).toHaveValue(original.name)

  await page.getByLabel('Search parts').fill('Bollard')
  await button(page, 'Bollard').tap()
  await page.touchscreen.tap(493, 485)
  await expect(page.locator('.piece-title b')).toHaveText('Bollard')
  await page.locator('.piece-title').tap()
  await expect(page.locator('.piece-note p')).toContainText('rail')
  await page.locator('.piece-title').tap()
  for (const [name, value] of [
    ['X', '-1.32'],
    ['Z', '-1.77'],
  ]) {
    const field = page.getByRole('textbox', { name, exact: true })
    await field.fill(value)
    await field.press('Enter')
  }
  const color = page.getByLabel('Object colour', { exact: true })
  await expect(color).toHaveValue('#855138')
  await color.fill('#a45436')
  await button(page, 'Undo').tap()
  await expect(color).toHaveValue('#855138')
  await button(page, 'Redo').tap()
  await expect(color).toHaveValue('#a45436')
  await button(page, '3D').tap()
  for (let i = 0; i < 4; i++) await button(page, 'Zoom in').tap()
  await expect(page.locator('.studio-save')).toContainText('Saved')
  await page.screenshot({ path: info.outputPath('part.jpg'), quality: 90 })

  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  const copy = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(copy.id).not.toBe(original.id)
  expect(copy.conditions).toEqual(original.conditions)
  expect(copy.parts.slice(0, -1)).toEqual(original.parts)
  expect(copy.parts.at(-1)).toMatchObject({ decor: 'bollard', x: -1.32, z: -1.77, color: '#a45436' })
  const shot = { yaw: -1.23, power: 0.46, tick: 0 }
  for (const h of [original, copy]) expect(completesCourse(compile(h), 1, [shot])).toBe(true)

  await button(page, 'AI playtest').tap()
  await expect(button(page, 'Challenge a friend')).toBeVisible({ timeout: 135000 })
  await button(page, 'Back to Studio').tap()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  expect(errors).toEqual([])
})
