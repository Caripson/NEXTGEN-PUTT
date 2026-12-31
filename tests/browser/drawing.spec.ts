import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, strokes } from './flows'

test('Draw and reshape a whole hole on a phone, rotate, undo, export and play it', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Draw a hole')
  const apply = button(page, 'Apply')
  const pins = page.locator('.edit-surface text').filter({ hasText: /^(?:\d+|●)$/ })
  await expect(apply).toBeDisabled()
  await page.touchscreen.tap(111, 535)
  await expect(pins).toHaveCount(1)
  await page.touchscreen.tap(111, 237)
  await expect(apply).toBeEnabled()
  await page.touchscreen.tap(279, 237)
  await page.touchscreen.tap(279, 520)
  await expect(pins).toHaveCount(4)
  const status = page.locator('.draw-status')
  await expect(status).toContainText('7 parts')
  // WebKit's computed text box is local to the SVG glyph. These guide
  // coordinates are the actual CSS-pixel projection on the edit surface.
  const y = async () => Number(await pins.last().getAttribute('y')) - 4
  const x = Number(await pins.last().getAttribute('x'))
  const prev = await y()
  await page.mouse.move(x, prev)
  await page.mouse.down()
  await page.mouse.move(x, prev - 57, { steps: 5 })
  await page.mouse.up()
  await expect.poll(y).toBeLessThan(prev - 47)
  await expect(pins).toHaveCount(4)
  await tap('Undo')
  await expect.poll(y).toBeCloseTo(prev, 1)
  await tap('Path settings')
  await page.getByRole('switch', { name: 'Round green' }).tap()
  await expect(status).toContainText('8 parts')
  await tap('Split leg')
  await expect(pins).toHaveCount(5)
  await tap('Undo')
  await expect(pins).toHaveCount(4)
  await page.getByLabel('Level', { exact: true }).fill('0.2')
  await page.getByLabel('Level', { exact: true }).press('Enter')
  await tap('Path settings')
  await expect(status).toHaveAttribute('data-issue', 'false')
  await page.screenshot({ path: info.outputPath('sketch.jpg'), quality: 91 })
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Fit course')
    await expect
      .poll(() =>
        pins.evaluateAll((nodes) =>
          nodes.every((el) => {
            return document
              .elementFromPoint(Number(el.getAttribute('x')), Number(el.getAttribute('y')) - 4)
              ?.classList.contains('edit-surface')
          }),
        ),
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath('draw-' + width + '.jpg'), quality: 90 })
  }
  await tap('Apply')
  await expect(page.locator('.piece-title b')).toHaveText('Cup')
  await tap('Undo')
  await expect(button(page, 'Draw a hole')).toBeVisible()
  await tap('Redo')
  await expect(button(page, 'Add a route')).toBeVisible()
  await tap('Add a route')
  await page.touchscreen.tap(260, 230)
  await page.keyboard.press('Escape')
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(h.parts.filter((p) => p.kind === 'cup')).toHaveLength(1)
  expect(h.parts.find((p) => p.kind === 'cup')?.y).toBe(0.2)
  expect(h.parts.filter((p) => p.kind === 'curve')).toHaveLength(2)
  expect(h.parts.filter((p) => p.kind === 'green')).toHaveLength(1)
  expect(validate(h)).toEqual([])
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await tap('Back to Studio')
  await expect(page.locator('.piece-title b')).toHaveText('Cup')
  expect(errors).toEqual([])
})

test('Sketch a complete hole with one stroke, compare fits, redraw, undo and keep the playable parts', async ({
  page,
  browserName,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Draw a hole')
  const apply = button(page, 'Apply')
  const pins = page.locator('.edit-surface text').filter({ hasText: /^(?:\d+|●)$/ })
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined
  const trace = async () => {
    const at = (t: number) => ({ x: 195 + 96 * Math.sin(t * Math.PI * 2), y: 630 - 484 * t, id: 1 })
    if (cdp) {
      for (const second of [false, true]) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(0.35)] })
        if (second)
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [at(0.35), { x: 112, y: 227, id: 2 }],
          })
        await cdp.send('Input.dispatchTouchEvent', {
          type: second ? 'touchEnd' : 'touchCancel',
          touchPoints: [],
        })
        await expect(pins).toHaveCount(0)
        await expect(apply).toBeDisabled()
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] })
    } else {
      await page.mouse.move(at(0).x, at(0).y)
      await page.mouse.down()
    }
    for (let i = 1; i <= 30; i++) {
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i / 30)] })
      else await page.mouse.move(at(i / 30).x, at(i / 30).y)
    }
    await capture('finger')
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.mouse.up()
  }
  await trace()
  await cdp?.detach()
  await expect(apply).toBeEnabled()
  await expect.poll(() => pins.count()).toBeGreaterThan(3)
  const before = await pins.count()
  await capture('line')
  await tap('Path settings')
  // The inspector changes first. Its markers render on the next Studio frame.
  const fitCount = async (label: string) => {
    await tap(label)
    await expect(button(page, label)).toHaveAttribute('aria-pressed', 'true')
    const position = await page.locator('.path-station strong').first().innerText()
    const count = Number(position.split('/').at(-1))
    expect(count).toBeGreaterThan(1)
    await expect(pins).toHaveCount(count)
    return count
  }
  const fewer = await fitCount('Simplify')
  expect(fewer).toBeLessThanOrEqual(before)
  expect(await fitCount('Precise')).toBeGreaterThanOrEqual(fewer)
  await page.getByRole('switch', { name: 'Show my stroke' }).tap()
  await expect(page.locator('.pen-offset')).toContainText('cm')
  await expect(page.locator('.edit-surface text').filter({ hasText: '●' }).first()).toBeVisible()
  await capture('comparison')
  expect(await fitCount('Smooth')).toBe(before)
  await tap('Redraw')
  await expect(apply).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(pins).toHaveCount(before)
  await expect(apply).toBeEnabled()
  await tap('Path settings')
  await tap('Redraw')
  await page.mouse.move(170, 580)
  await page.mouse.down()
  await page.mouse.move(171, 170, { steps: 10 })
  await page.mouse.up()
  await expect(pins).toHaveCount(2)
  await tap('Undo')
  await expect(pins).toHaveCount(before)
  await tap('3D')
  await tap('Fit course')
  await capture('scene')
  await tap('Apply')
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(h.parts.filter((p) => p.kind === 'curve').length).toBeGreaterThan(0)
  expect(h.parts.filter((p) => p.kind === 'tee' || p.kind === 'cup')).toHaveLength(2)
  expect(validate(h).filter((i) => i.fatal)).toEqual([])
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await capture('ready')
  await tap('Back to Studio')
  expect(errors).toEqual([])
})
