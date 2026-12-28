import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse, writeCourse } from '../../src/course/format'
import { envelope } from '../../src/course/model'
import { validate } from '../../src/course/validate'
import { generate, recipe } from '../../src/editor/quickBuild'
import { readPath } from '../../src/editor/recover'
import { paintedFrames } from '../ball-frame'
import { begin, button, strokes } from './flows'

test('Reopen the whole path on an imported bend. Carry its gate, inspect, undo and reopen after play', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const tap = (name: string) => button(page, name).tap()
  const capture = async (key: string) => {
    // The HTML handles can appear before the switch between plan and 3D
    // has reached the composited WebGL view.
    await expect(button(page, '3D')).toHaveAttribute('aria-pressed', String(key === 'rebuild'))
    await page.evaluate(paintedFrames)
    await page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  }
  const exportHole = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  }
  const source = generate(
    { ...recipe(), challenge: 'gate', scenery: false },
    'Sun curve',
    'reopen',
  ).hole
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  await tap('Course Studio')
  await page.locator('input[type=file]').setInputFiles({
    name: 'path.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([source]))),
  })
  await page.locator('.tile-open').filter({ hasText: 'Sun curve' }).tap()
  await tap('Tool guide')
  const find = page.getByRole('searchbox', { name: 'Find tools or parts' })
  await find.fill('Edit entire path')
  await find.press('Enter')
  await expect(page.locator('.draw-status')).toContainText('6 parts')
  await tap('Path settings')
  const carry = page.getByRole('switch', { name: 'Move with path' })
  await expect(carry).toHaveAttribute('aria-checked', 'true')
  await capture('tools')
  await carry.tap()
  await expect(carry).toHaveAttribute('aria-checked', 'false')
  await tap('Undo')
  await expect(carry).toHaveAttribute('aria-checked', 'true')
  await tap('Point −')
  const shift = page.locator('.path-station details')
  await shift.locator('summary').tap()
  const x = shift.getByLabel('X', { exact: true })
  await x.fill('1.25')
  await x.press('Enter')
  await expect(page.locator('.draw-status')).toHaveAttribute('data-issue', 'false')
  await tap('Path settings')
  await tap('Fit course')
  await capture('bend')
  await tap('3D')
  await tap('Fit course')
  await capture('rebuild')
  await tap('Apply')
  await page.setViewportSize({ width: 1180, height: 820 })
  const changed = await exportHole()
  const path = readPath(changed)
  expect(path?.pins[1].x).toBeCloseTo(1.25, 4)
  expect(changed.parts.find((p) => p.kind === 'gate')!.x).toBeGreaterThan(0.1)
  expect(changed.parts.find((p) => p.kind === 'island')).toEqual(
    source.parts.find((p) => p.kind === 'island'),
  )
  expect(validate(changed).filter((i) => i.fatal)).toEqual([])
  await tap('Undo')
  expect((await exportHole()).parts).toEqual(source.parts)
  await tap('Redo')
  expect((await exportHole()).parts).toEqual(changed.parts)
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await tap('Back to Studio')
  await tap('Edit entire path')
  await expect(page.locator('.draw-status')).toContainText('6 parts')
  await capture('again')
  await tap('Cancel')
  expect((await exportHole()).parts).toEqual(changed.parts)
  await page.keyboard.press('Shift+b')
  await expect(page.locator('.draw-status')).toContainText('6 parts')
  await page.keyboard.press('Escape')
  expect(errors).toEqual([])
})
