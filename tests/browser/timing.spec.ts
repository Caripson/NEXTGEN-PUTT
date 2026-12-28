import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse, writeCourse } from '../../src/course/format'
import { envelope, part } from '../../src/course/model'
import { template } from '../../src/editor/templates'
import { begin, button } from './flows'

async function open(page: Page) {
  const errors = await begin(page)
  await button(page, 'Course Studio').tap()
  const h = template('Clockwork', 'line')
  h.parts.push(
    part('pendulum', 'a', 0, -2.36),
    part('shutters', 'b', 0, -4),
    part('orbit', 'c', 0, -5.88),
  )
  await page.locator('input[type=file]').setInputFiles({
    name: 'clock.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await page.locator('.tile-open').filter({ hasText: 'Clockwork' }).first().tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  return errors
}

async function save(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}

test('Time several obstacles on the same clock, use the timeline as shot delay, undo and cancel', async ({
  page,
}, info) => {
  test.setTimeout(400000)
  const tap = (name: string) => button(page, name).tap()
  const photo = (id: string) => page.screenshot({ path: info.outputPath(id + '.jpg'), quality: 93 })
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await open(page)
  const original = await save(page)
  await tap('Obstacle timing')
  const time = page.getByRole('slider', { name: 'Timeline', exact: true })
  await expect(time).toHaveValue('0')
  await expect(page.locator('.draw-status')).toContainText('Blocked')
  await time.fill('100')
  await expect(page.locator('.draw-status')).toContainText('Clear')
  await photo('pendulum')
  await tap('One tick back')
  await expect(time).toHaveValue('99')
  await page.keyboard.press('ArrowRight')
  await expect(time).toHaveValue('100')
  await tap('Adjust')
  const speed = page.getByRole('textbox', { name: 'Speed', exact: true })
  await speed.fill('94')
  await speed.press('Enter')
  await expect(speed).toHaveValue('94')
  await tap('Timeline')
  await tap('Stagger')
  await tap('Select obstacle 2 · Double door')
  await photo('doors')
  await tap('Adjust')
  await expect(speed).toHaveValue('94')
  await expect(page.getByRole('textbox', { name: 'Phase', exact: true })).toHaveValue('-23.5')
  await tap('Timeline')
  await tap('Select obstacle 3 · Orbit bumper')
  await tap('3D')
  await tap('Fit course')
  await time.fill('144')
  await photo('plan')
  await page.getByRole('button', { name: /Apply and open Shot Lab/ }).tap()
  await expect(page.getByRole('textbox', { name: 'Delay', exact: true })).toHaveValue('1.2')
  await tap('Back to editing')
  const result = await save(page)
  expect(result.parts.slice(-3).map((p) => p.phase)).toEqual([0, -23.5, -47])
  await tap('Undo')
  expect((await save(page)).parts).toEqual(original.parts)
  await page.keyboard.press('t')
  await time.fill('286')
  await tap('Make this the starting phase')
  await expect(time).toHaveValue('0')
  await tap('Cancel')
  expect((await save(page)).parts).toEqual(original.parts)
  expect(issues).toEqual([])
})

test('Scrub the timing ruler and fold its mobile controls while the mechanism keeps moving', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const tap = (name: string) => button(page, name).tap()
  const photo = (id: string) => page.screenshot({ path: info.outputPath(id + '.jpg'), quality: 91 })
  await page.setViewportSize({ width: 320, height: 568 })
  const issues = await open(page)
  await page.keyboard.press('t')
  const clock = page.getByRole('slider', { name: 'Timeline', exact: true })
  await clock.fill('145')
  await tap('Play at quarter speed')
  await expect(page.locator('.drive-scrub .drive-ruler span').first()).toBeInViewport()
  await photo('portrait')
  await tap('Obstacle timing')
  await tap('Play')
  const stamp = page.locator('.draw-status span')
  const before = await stamp.innerText()
  await expect(stamp).not.toHaveText(before)
  await tap('Pause')
  await photo('view')
  await page.setViewportSize({ width: 568, height: 320 })
  await tap('Obstacle timing')
  await tap('Adjust')
  await page.getByRole('slider', { name: 'Phase · Adjust' }).fill('77')
  await photo('landscape')
  await tap('Done')
  await expect(page.locator('.editor:not(.timing)')).toBeVisible()
  expect(issues).toEqual([])
})
