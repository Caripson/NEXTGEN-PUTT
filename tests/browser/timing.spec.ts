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

test('Draw a path for a bumper. Drag a pin, add a stop, scrub, preview, export and undo the whole drive', async ({
  page,
}, info) => {
  test.setTimeout(420000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (id: string) => page.screenshot({ path: info.outputPath(id + '.jpg'), quality: 92 })
  await page.setViewportSize({ width: 1180, height: 770 })
  const issues = await open(page)
  const original = await save(page)
  await tap('Obstacle timing')
  await tap('Select obstacle 3 · Orbit bumper')
  await tap('Motion')
  await tap('Eight')
  const pins = page.locator('.edit-surface text')
  await expect(pins).toHaveCount(6)
  await capture('eight')
  await tap('Line')
  await expect(pins).toHaveCount(2)
  await tap('Split leg')
  await expect(pins).toHaveCount(3)
  // The text anchor is the centre of the touch handle. The WebKit
  // protocol returns (0,0) for SVG text bounding boxes in this view.
  const { x, y } = await pins.nth(1).evaluate((q) => ({
    x: Number(q.getAttribute('x')),
    y: Number(q.getAttribute('y')) - 4,
  }))
  expect(x).toBeGreaterThan(30)
  expect(y).toBeGreaterThan(90)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 6, y - 54, { steps: 5 })
  await page.mouse.up()
  const z = page.getByRole('textbox', { name: 'Local Z', exact: true })
  await expect(z).not.toHaveValue('0')
  const depth = await z.inputValue()
  await tap('Undo')
  await expect(z).toHaveValue('0')
  await tap('Redo')
  await expect(z).toHaveValue(depth)
  const wait = page.getByRole('textbox', { name: 'Hold time', exact: true })
  await wait.fill('20')
  await wait.press('Enter')
  await tap('Loop')
  await expect(button(page, 'Loop')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('slider', { name: 'Timeline', exact: true }).fill('120')
  await tap('Be here at selected time')
  await capture('stop')
  await tap('3D')
  await tap('Play')
  const text = page.locator('.draw-status span')
  await expect(text).not.toHaveText(await text.innerText())
  await capture('scene')
  await tap('Pause')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    const bar = page.locator('.motion-tools')
    await expect.poll(() => bar.evaluate((q) => q.scrollWidth - q.clientWidth)).toBeLessThan(2)
    await expect
      .poll(() =>
        pins.evaluateAll((ns) => {
          const points = ns.map((n) => [Number(n.getAttribute('x')), Number(n.getAttribute('y'))])
          return Math.hypot(points[0][0] - points[2][0], points[0][1] - points[2][1])
        }),
      )
      .toBeGreaterThan(94)
    await bar.locator('p').first().scrollIntoViewIfNeeded()
    await capture('motion' + width)
  }
  await tap('Done')
  const hole = await save(page)
  const p = hole.parts.at(-1)!
  expect(p.route?.loop).toBe(true)
  expect(p.route?.pins).toHaveLength(3)
  expect(p.route?.pins[1].hold).toBe(20)
  expect(p.route?.pins[1].z).toBe(+depth)
  expect(p.phase).not.toBe(0)
  await tap('Undo')
  expect((await save(page)).parts).toEqual(original.parts)
  await tap('Redo')
  expect((await save(page)).parts).toEqual(hole.parts)
  expect(issues).toEqual([])
})
