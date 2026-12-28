import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { begin, button } from './flows'

test('Preview a rotated part before committing. Touch cancellation, hover and moving leave no stray copy', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  await page.setViewportSize({ width: 1240, height: 752 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  const save = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
    return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  }
  const original = await save()
  const heading = page.locator('.edit-surface text')
  await tap('Cave')
  await page.mouse.move(603, 354)
  await expect(heading).toContainText('0°')
  await capture('hover')
  await page.keyboard.press('r')
  await expect(heading).toContainText('15°')
  await page.mouse.down()
  await page.mouse.move(680, 309, { steps: 4 })
  await capture('drag')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  await page.keyboard.press('Escape')
  expect(await save()).toEqual(original)
  await tap('3D')
  await tap('Palm')
  await tap('Rotate before placing')
  await page.mouse.move(780, 349)
  await expect(heading).toContainText('15°')
  await capture('palm')
  await page.mouse.click(780, 349)
  await expect(page.getByLabel('Heading', { exact: true })).toHaveValue('15')
  const planted = await save()
  expect(planted.parts.length).toBe(original.parts.length + 1)
  expect(planted.parts.at(-1)?.decor).toBe('palm')
  await page.getByLabel('Foundation', { exact: true }).selectOption('moss')
  const width = page.getByLabel('Base width', { exact: true })
  await width.fill('4.85')
  await width.press('Enter')
  await tap('Shape in view')
  await page.getByRole('combobox', { name: 'Dimension' }).selectOption('width')
  await expect(page.locator('.shape-value output')).toHaveText('4.85 m')
  await capture('bank')
  expect((await save()).parts.at(-1)).toMatchObject({
    width: 4.85,
    mount: 'moss',
    height: planted.parts.at(-1)?.height,
  })
  await tap('Shape in view')
  await tap('Undo')
  await tap('Undo')
  const restored = await save()
  expect(restored.revision).toBeGreaterThan(planted.revision)
  expect(restored).toEqual({ ...planted, revision: restored.revision })
  await tap('3D')
  await tap('Undo')
  await page.setViewportSize({ width: 375, height: 720 })
  await tap('Parts')
  await tap('Pyramid')
  await tap('Rotate before placing')
  await expect(heading).toContainText('15°')
  await capture('small')
  await page.touchscreen.tap(239, 375)
  const made = await save()
  expect(made.parts.length).toBe(original.parts.length + 1)
  expect(made.parts.at(-1)?.yaw).toBe(15)
  expect(made.parts.at(-1)?.decor).toBe('pyramid')
  expect(errors).toEqual([])
})
