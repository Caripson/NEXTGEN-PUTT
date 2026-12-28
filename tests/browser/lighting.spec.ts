import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { distance } from '../../src/course/model'
import { projector } from '../../src/course/beam'
import { begin, button, strokes } from './flows'

test('Train a spotlight on the cup, adjust its colour and throw, then drag the target and undo', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const save = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  }
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  await page.getByLabel('Search parts').fill('spotlight')
  await tap('Spotlight')
  await page.touchscreen.tap(589, 362)
  const field = async (name: string, value: string) => {
    const control = page.getByRole('textbox', { name, exact: true })
    await control.fill(value)
    await control.press('Enter')
    await expect(control).toHaveValue(value)
  }
  await field('X', '-1.6')
  await field('Z', '-3.1')
  await field('Light radius', '1.65')
  await field('Brightness', '1.71')
  await page.getByLabel('Object colour', { exact: true }).fill('#bd36ff')
  await tap('Aim at cup')
  const stored = await save()
  const spot = stored.parts.find((p) => p.decor === 'spotlight')!
  expect(spot.color).toBe('#bd36ff')
  expect(spot.lamp).toMatchObject({ intensity: 1.71, radius: 1.65 })
  expect(
    distance(
      projector(spot).target,
      stored.parts.find((p) => p.kind === 'cup')!,
    ),
  ).toBeLessThan(0.001)
  const cross = page.locator('.edit-surface [data-dimension="spotlight"]')
  await expect(cross).toBeVisible()
  await page.screenshot({ path: info.outputPath('aim.jpg') })
  const drag = async () => {
    const rect = (await cross.boundingBox())!
    expect(rect.width).toBeGreaterThanOrEqual(44)
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 18, y + 97, { steps: 4 })
  }
  await drag()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  expect((await save()).parts.at(-1)).toEqual(spot)
  await drag()
  await page.mouse.up()
  expect((await save()).parts.at(-1)?.lamp).not.toEqual(spot.lamp)
  await tap('Undo')
  expect((await save()).parts.at(-1)).toEqual(spot)
  await tap('3D')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(
    page.locator('.studio-tabs').getByRole('button', { name: 'Parts', exact: true }),
  ).toBeVisible()
  if ((await button(page, 'Properties').getAttribute('aria-pressed')) !== 'true')
    await tap('Properties')
  await button(page, 'Aim at tee').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('handset.jpg') })
  await tap('Aim at tee')
  await page.setViewportSize({ width: 1280, height: 720 })
  const old = stored.parts.find((p) => p.kind === 'tee')!
  expect(distance(projector((await save()).parts.at(-1)!).target, old)).toBeLessThan(0.001)
  await tap('Playtest')
  await expect(strokes(page)).toBeVisible()
  await page.screenshot({ path: info.outputPath('play.jpg') })
  expect(issues).toEqual([])
})
