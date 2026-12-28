import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, strokes } from './flows'

test('Create an elevated hole from ordinary editable parts, preview the tee and play it', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (label: string) =>
    page.screenshot({ path: info.outputPath(label + '.jpg'), quality: 93 })
  await page.setViewportSize({ width: 1280, height: 720 })
  const errors = await begin(page)
  await tap('Course Studio')
  await page.locator('.quick-build-link').tap()
  await expect(page.locator('.build-settings')).toBeVisible()
  await capture('layout')
  await tap('Overpass')
  await tap('Short')
  await tap('3 m')
  await tap('Mirror')
  await tap('Next')
  await tap('Pendulum')
  await capture('challenge')
  await tap('Next')
  await tap('Giza oasis')
  await expect(page.locator('.build-settings')).toHaveAttribute('aria-busy', 'false')
  await page.getByRole('combobox', { name: 'Light' }).selectOption('gold')
  await tap('Shot')
  await capture('tee')
  await page.setViewportSize({ width: 320, height: 568 })
  await capture('tee320')
  await tap('Next')
  await page.getByRole('textbox', { name: 'Hole name' }).fill('Sunset crossing')
  await page.keyboard.press('Enter')
  await tap('Top down')
  await capture('name320')
  await tap('Back')
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await tap('Keep building')
  await page.setViewportSize({ width: 568, height: 320 })
  await tap('3D')
  await capture('finish568')
  await tap('Open in editor')
  await expect(page.locator('.editor')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(h.name).toBe('Sunset crossing')
  expect(h.conditions).toMatchObject({ place: 'giza', daylight: 0.36 })
  expect(h.parts.map((p) => p.kind)).toEqual(
    expect.arrayContaining(['island', 'bridge', 'pendulum', 'decor', 'cup', 'tee']),
  )
  expect(validate(h)).toEqual([])
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await capture('play')
  expect(errors).toEqual([])
})

test('Try a jump straight from the builder and keep one local copy', async ({ page }, info) => {
  test.setTimeout(240000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  await page.goto('./play/?studio=build')
  await expect(button(page, 'Jump')).toBeVisible({ timeout: 60000 })
  await button(page, 'Jump').tap()
  await page.screenshot({ path: info.outputPath('jump.jpg'), quality: 93 })
  await button(page, 'Playtest').tap()
  await expect(strokes(page)).toHaveText('0')
  await page.reload()
  await button(page, 'Course Studio').tap()
  await expect(page.locator('.tile-open')).toHaveCount(1)
  await page.locator('.tile-open').tap()
  await expect(page.locator('.studio-name input')).toHaveValue('My new hole')
  expect(errors).toEqual([])
})
