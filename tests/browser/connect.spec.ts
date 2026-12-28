import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { gap } from '../helpers'
import { envelope } from '../../src/course/model'
import { readCourse, writeCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, strokes } from './flows'

test('Connect two sockets by touch at different widths and levels, inspect in 3D, undo and play', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (label: string) =>
    page.screenshot({ path: info.outputPath(label + '.jpg'), quality: 93 })
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  await tap('Course Studio')
  await page.locator('input[type=file]').setInputFiles({
    name: 'gap.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([gap()]))),
  })
  await page.locator('.tile-open').filter({ hasText: 'Two ends' }).tap()
  await tap('Add a route')
  const port = async (number: number) => {
    const text = page.locator('.edit-surface text').filter({ hasText: new RegExp('^' + number + '$') })
    await expect(text).toHaveCount(1)
    const p = await text.evaluate((e) => ({
      x: Number(e.getAttribute('x')),
      y: Number(e.getAttribute('y')) - 4,
    }))
    await page.touchscreen.tap(p.x, p.y)
  }
  const status = page.locator('.draw-status')
  await capture('choose')
  await port(2)
  await expect(status).toContainText('another socket')
  await port(3)
  await expect(status).toContainText('Ends connected')
  await expect(button(page, 'Apply')).toBeEnabled()
  await tap('3D')
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await capture('inspect')
  await tap('Undo')
  await expect(button(page, 'Apply')).toBeDisabled()
  await tap('Path settings')
  const target = page.getByRole('combobox', { name: 'Connect to socket' })
  await target.selectOption('2')
  await expect(status).toContainText('Ends connected')
  await page.setViewportSize({ width: 1280, height: 720 })
  await tap('Fit course')
  await capture('taper')
  await tap('Split leg')
  await expect(page.locator('.path-station strong')).toContainText('2 / 3')
  await tap('Undo')
  await tap('Apply')
  const save = async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      button(page, 'Export').click(),
    ])
    return readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  }
  const h = await save()
  expect(h.parts.slice(0, 4).map((p) => p.walls)).toEqual([undefined, 7, 11, undefined])
  expect(h.parts.slice(4).map((p) => p.kind)).toEqual(['curve', 'straight', 'contour', 'curve'])
  expect(validate(h)).toEqual([])
  await tap('Undo')
  expect((await save()).parts.map((p) => p.walls)).toEqual([undefined, 15, 15, undefined])
  await tap('Redo')
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await capture('play')
  expect(errors).toEqual([])
})
