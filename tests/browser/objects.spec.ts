import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { catalogue } from '../../src/editor/palette'
import { places } from '../../src/course/model'
import { begin, button, strokes } from './flows'

test('Search, place scenery and a playable arch, then verify, export and play a copy', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 1280, height: 800 })
  const issues = await begin(page)
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'First putt' }).click()
  const shelf = page.getByLabel('Category', { exact: true })
  const cards = page.locator('.palette .part-btn')
  await expect(cards).toHaveCount(catalogue.length)
  const search = page.getByLabel('Search parts')
  const field = async (name: string, value: string) => {
    const input = page.getByRole('textbox', { name, exact: true })
    await input.fill(value)
    await input.press('Enter')
    await expect(input).toHaveValue(value)
  }
  const place = async (name: string, x: string, z: string) => {
    await button(page, name).click()
    await page.mouse.click(608, 390)
    await field('X', x)
    await field('Z', z)
  }
  await shelf.selectOption('nature')
  await expect(button(page, 'Palm')).toBeVisible()
  await expect(button(page, 'Cave')).toHaveCount(0)
  await place('Palm', '-3.1', '-2.2')
  await page.getByLabel('Foundation').selectOption('sand')
  await button(page, 'Rotate').click()
  await expect(page.getByLabel('Heading', { exact: true })).toHaveValue('15')
  await button(page, 'Duplicate').click()
  await button(page, 'Undo').click()
  await search.fill('pyram')
  await expect(cards).toHaveCount(2)
  await place('Pyramid', '5.2', '-4.8')
  await expect(page.locator('.piece-title')).toContainText('Pyramid')
  const pigment = page.getByLabel('Object colour', { exact: true })
  await expect(pigment).toHaveValue('#ebbe78')
  await pigment.fill('#d5311a')
  await button(page, 'Original colour').click()
  await expect(pigment).toHaveValue('#ebbe78')
  await pigment.fill('#ce9b3f')
  await search.fill('Cave')
  await expect(cards).toHaveCount(1)
  await place('Cave', '0', '-3.5')
  await field('Clear width', '1.4')
  await field('Centre height', '1.3')
  await button(page, '3D').click()
  await expect(page.locator('.piece-title img')).toBeVisible()
  await page.screenshot({ path: info.outputPath('custom.jpg') })
  await button(page, 'AI playtest').click()
  // A direct putt can finish before the speed control is clicked. Exercise
  // normal playback here and test the toggle across six AI turns in levels.
  await expect(button(page, 'Challenge a friend')).toBeVisible({ timeout: 135000 })
  await button(page, 'Back to Studio').click()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  await button(page, 'Checks').click()
  await page.locator('.proof summary').click()
  const argumentsText = await page.getByLabel('Exact shots for holecheck').inputValue()
  expect(argumentsText).toMatch(/^--seed -?\d+ --shot /)
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await shelf.selectOption('recent')
  await expect(cards).toHaveCount(3)
  const download = page.waitForEvent('download')
  await button(page, 'Export').click()
  const payload = await readFile(await (await download).path())
  const h = readCourse(payload.toString()).holes[0]
  expect(h.parts.filter((v) => v.decor === 'palm')).toHaveLength(1)
  expect(h.parts.find((v) => v.decor === 'palm')?.mount).toBe('sand')
  expect(h.parts.find((v) => v.decor === 'pyramid')?.color).toBe('#ce9b3f')
  expect(h.parts.find((v) => v.decor === 'pyramid')?.x).toBe(5.2)
  expect(h.parts.find((v) => v.kind === 'cave')?.height).toBe(1.3)
  await button(page, 'Back').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'lagoon.ngputt.json', mimeType: 'application/json', buffer: payload })
  await expect(page.locator('.tile')).toHaveCount(2)
  await page
    .locator('.tile')
    .filter({ hasText: 'Draft' })
    .getByRole('button', { name: 'Play First putt' })
    .click()
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})

test('All piece pictures load on a phone and the selected theme survives a rotation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await begin(page)
  await button(page, 'Course Studio').tap()
  await page.locator('.tile').filter({ hasText: 'Crystal Lagoon' }).tap()
  const cards = page.locator('.palette .part-btn img')
  await expect(cards).toHaveCount(catalogue.length)
  const broken = await cards.evaluateAll(async (rows) => {
    const images = rows as HTMLImageElement[]
    for (const image of images) image.loading = 'eager'
    await Promise.all(images.map((image) => image.decode().catch(() => {})))
    return images
      .filter((el) => el.naturalWidth !== 240 || el.naturalHeight !== 160)
      .map((el) => el.src)
  })
  expect(broken).toEqual([])
  await page.getByLabel('Category', { exact: true }).selectOption('buildings')
  await button(page, 'Pagoda').tap()
  await page.touchscreen.tap(309, 378)
  await page.setViewportSize({ width: 844, height: 390 })
  await button(page, 'Properties').tap()
  await expect(page.locator('.piece-title')).toContainText('Pagoda')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.studio-tabs').getByRole('button', { name: 'Parts', exact: true }).first().tap()
  await expect(page.getByLabel('Category', { exact: true })).toHaveValue('buildings')
  expect(issues).toEqual([])
})

test('The landscape gallery stays legible when rotated. A new landscape and weather survive export and undo', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await begin(page)
  await button(page, 'Course Studio').tap()
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  await button(page, 'Environment').tap()
  await button(page, 'Choose scenery').tap()
  const gallery = page.getByRole('dialog', { name: 'Choose scenery' })
  const tiles = gallery.locator('.landscape-list button')
  await expect(tiles).toHaveCount(places.length)
  const imgs = tiles.locator('img')
  expect(
    await imgs.evaluateAll(async (rows) => {
      const images = rows as HTMLImageElement[]
      for (const image of images) image.loading = 'eager'
      await Promise.all(images.map((image) => image.decode().catch(() => {})))
      return images.filter((x) => x.naturalWidth !== 496 || x.naturalHeight !== 279).map((x) => x.src)
    }),
  ).toEqual([])
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
    [1280, 790],
  ]) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        tiles.evaluateAll((buttons) =>
          buttons
            .filter((x) => {
              const box = x.getBoundingClientRect(),
                label = x.querySelector('span')!.getBoundingClientRect()
              return (
                box.width < 44 ||
                box.height < 44 ||
                label.bottom > box.bottom + 1 ||
                label.right > box.right + 1 ||
                x.scrollWidth > x.clientWidth + 1
              )
            })
            .map((x) => x.textContent),
        ),
      )
      .toEqual([])
  }
  await page.screenshot({ path: info.outputPath('environments.jpg') })
  await button(page, 'Hidden cenote').tap()
  const place = page.getByLabel('Location', { exact: true })
  await expect(place).toHaveValue('cenote')
  await button(page, 'Undo').tap()
  await expect(place).toHaveValue('tylosand')
  await button(page, 'Redo').tap()
  await expect(place).toHaveValue('cenote')
  await button(page, '3D').tap()
  const sky = page.getByLabel('Atmosphere', { exact: true })
  for (const effect of [
    'rain',
    'snow',
    'petals',
    'fireflies',
    'dust',
    'spray',
    'mist',
    'clear',
    'rain',
  ]) {
    await sky.selectOption(effect)
    await expect(sky).toHaveValue(effect)
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
  }
  const download = page.waitForEvent('download')
  await button(page, 'Export').click()
  const h = readCourse(await readFile(await (await download).path(), 'utf8')).holes[0]
  expect(h.conditions.place).toBe('cenote')
  expect(h.conditions.weather).toBe('rain')
  expect(h.parts).toHaveLength(4)
  expect(issues).toEqual([])
})

test('Kyoto keeps the petal setting through weather changes, undo and export', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await begin(page)
  await page.goto('./play/?studio=kyoto')
  await button(page, 'Environment').tap()
  const toggle = page.getByRole('switch', { name: 'Petals slow the ball' })
  const weather = page.getByLabel('Atmosphere', { exact: true })
  await expect(toggle).toBeChecked()
  await toggle.tap()
  await expect(toggle).not.toBeChecked()
  await button(page, 'Undo').tap()
  await expect(toggle).toBeChecked()
  await weather.selectOption('clear')
  await expect(toggle).toHaveCount(0)
  await weather.selectOption('petals')
  await expect(toggle).toBeChecked()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  const h = readCourse(await readFile(await download.path(), 'utf8')).holes[0]
  expect(h.conditions).toMatchObject({ place: 'kyoto', weather: 'petals', petalDrag: true })
  expect(issues).toEqual([])
})

test('Paint a grove with a single undo. Hide scenery on the plan then inspect and export it', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  await page.setViewportSize({ width: 1280, height: 800 })
  const issues = await begin(page)
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'First putt' }).click()
  const count = page.locator('.panel-left > header small')
  await expect(count).toHaveText('4/240')
  await button(page, 'Palm').click()
  await button(page, 'Brush').click()
  await page.mouse.move(408, 206)
  await page.mouse.down()
  await page.mouse.move(430, 653, { steps: 10 })
  await page.mouse.up()
  await expect(count).not.toHaveText('4/240')
  const after = await count.textContent()
  expect(parseInt(after!, 10)).toBeGreaterThan(5)
  await expect(button(page, 'Brush')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Undo').tap()
  await expect(count).toHaveText('4/240')
  await button(page, 'Redo').tap()
  await expect(count).toHaveText(after!)
  await page.keyboard.press('Escape')
  await button(page, 'Environment').tap()
  await page.getByRole('switch', { name: 'Show scenery on plan' }).click()
  await expect(button(page, 'Scenery hidden')).toBeVisible()
  await button(page, '3D').tap()
  await expect(button(page, 'Scenery hidden')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('grove.jpg') })
  await button(page, '3D').tap()
  await button(page, 'Scenery hidden').tap()
  await expect(button(page, 'Scenery hidden')).toHaveCount(0)
  const download = page.waitForEvent('download')
  await button(page, 'Export').click()
  const h = readCourse(await readFile(await (await download).path(), 'utf8')).holes[0]
  expect(h.parts.filter((v) => v.decor === 'palm')).toHaveLength(parseInt(after!, 10) - 4)
  expect(issues).toEqual([])
})
