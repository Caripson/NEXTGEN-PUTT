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
  await page.setViewportSize({ width: 390, height: 844 })
  if (await page.locator('.studio-tabs button[aria-pressed=true]').count()) await tap('Properties')
  await tap('Zoom in')
  await capture('bank-mobile')
  await page.setViewportSize({ width: 1240, height: 752 })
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

test('Build and playtest with a keyboard. Placement, rotating, snapping and undo share the pointer path', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1210, height: 752 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ quality: 'low', language: 'en', reduced: true }),
    ),
  )
  const press = (key: string) => page.keyboard.press(key)
  const select = async (name: string) => {
    await press('Control+k')
    const search = page.getByRole('searchbox', { name: 'Find tools or parts' })
    await expect(search).toBeFocused()
    await page.keyboard.type(name)
    await press('Enter')
    await expect(page.locator('.edit-surface')).toBeFocused()
    await expect(page.locator('.stamp-tray b')).toContainText(name)
  }
  const tabTo = async (target: ReturnType<typeof button>) => {
    for (let i = 0; i < 22; i++) {
      if (await target.evaluate((el) => document.activeElement === el)) return
      await press('Tab')
    }
    await expect(target).toBeFocused()
  }
  await page.goto('./play/?studio=tylosand')
  await expect(page.locator('.editor')).toBeVisible({ timeout: 90000 })
  const base = readCourse(await readFile('public/holes/tylosand.ngputt.json', 'utf8')).holes[0]
  await select('Straight')
  const label = page.locator('.edit-surface text')
  await press('n')
  // The first connection is on the isolated end of the tee deck.
  await expect(label).toContainText('Z 1.22')
  const at = await label.textContent()
  await press('n')
  await expect(label).not.toHaveText(at!)
  await press('Shift+n')
  await expect(label).toHaveText(at!)
  await press('Escape')
  await expect(page.locator('.stamp-tray')).toHaveCount(0)
  await select('Palm')
  await press('Home')
  for (let i = 0; i < 10; i++) await press('ArrowRight')
  await press('Shift+ArrowUp')
  await press('r')
  await expect(label).toContainText('15°')
  await page.screenshot({ path: info.outputPath('keyboard-palm.jpg'), quality: 92 })
  await press('Enter')
  await expect(page.locator('.piece-title')).toContainText('Palm')
  await press('Control+z')
  await expect(button(page, 'Redo')).toBeEnabled()
  await press('Control+Shift+z')
  await expect(page.locator('.piece-title')).toContainText('Palm')
  await tabTo(button(page, 'Export'))
  const [file] = await Promise.all([page.waitForEvent('download'), press('Enter')])
  const edited = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(edited.parts).toHaveLength(base.parts.length + 1)
  expect(edited.parts.slice(0, -1)).toEqual(base.parts)
  expect(edited.parts.at(-1)).toMatchObject({ decor: 'palm', yaw: 15 })
  expect(edited.parts.at(-1)!.x).toBeGreaterThan(1)
  await tabTo(page.locator('.playtest'))
  await press('Enter')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await press('1')
  await press('Enter')
  await expect(page.getByTestId('strokes')).toHaveText('1')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await tabTo(page.locator('.back-editor'))
  await press('Enter')
  await expect(page.locator('.piece-title')).toContainText('Palm')
  await expect(button(page, 'Undo')).toBeEnabled()
  expect(errors).toEqual([])
})
