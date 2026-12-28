import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { template } from '../../src/editor/templates'
import { exampleNames } from '../../src/editor/sets'
import { begin, button, strokes } from './flows'

async function exportHole(page: Page, name = 'Export') {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, name).click()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}
test('Upgrade an existing Studio, place a cave set, edit its group, and reuse it after reload', async ({
  page,
}, info) => {
  test.setTimeout(520000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('./')
  const h = template('First draft', 'line')
  await page.evaluate(
    (hole) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('nextgen-putt', 1)
        request.onupgradeneeded = () => {
          for (const id of ['holes', 'matches', 'replays', 'playlists'])
            request.result.createObjectStore(id, { keyPath: 'id' })
        }
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('holes', 'readwrite')
          tx.objectStore('holes').put({
            hole,
            id: hole.id,
            updated: Date.now(),
            thumbnail: '',
            history: [],
          })
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
        request.onerror = () => reject(request.error)
      }),
    h,
  )
  const errors = await begin(page)
  const press = (name: string) => button(page, name).click()
  const capture = (file: string) =>
    page.screenshot({ path: info.outputPath(file + '.jpg'), quality: 92 })
  await press('Course Studio')
  await page.locator('.tile-open').filter({ hasText: 'First draft' }).click()
  await expect(page.locator('.panel-left > header small')).toHaveText('4/240')
  await press('Build sets')
  const dialog = page.getByRole('dialog', { name: 'Build sets' })
  await expect(dialog.locator('.set-tile')).toHaveCount(exampleNames.length)
  expect(
    await dialog.locator('img').evaluateAll(async (elements) => {
      const images = elements.filter((el) => el instanceof HTMLImageElement)
      await Promise.all(
        images.map((el) => {
          el.loading = 'eager'
          return el.decode()
        }),
      )
      return (
        elements.length > 0 &&
        images.length === elements.length &&
        images.every((el) => el.naturalWidth === 240 && el.naturalHeight === 160)
      )
    }),
  ).toBe(true)
  await capture('sets')
  await press('Hidden grotto')
  await page.mouse.move(620, 389)
  await capture('preview')
  await page.mouse.click(620, 389)
  const group = page.locator('.group-summary')
  await expect(group).toHaveText('7 selected')
  await capture('group')
  const first = await exportHole(page)
  expect(first.parts.slice(0, 4)).toEqual(h.parts)
  expect(first.parts.slice(4).map((p) => p.decor ?? p.kind)).toEqual([
    'cave',
    'palm',
    'palm',
    'fern',
    'flowers',
    'rock',
    'islet',
  ])
  expect(first.parts[4].x).toBeCloseTo(0, 8)
  await press('Mirror')
  await press('Rotate')
  await expect(group).toHaveText('7 selected')
  const changed = await exportHole(page)
  expect(changed.parts.slice(4).map((p) => p.yaw)).not.toEqual(first.parts.slice(4).map((p) => p.yaw))
  await press('Undo')
  await press('Undo')
  expect((await exportHole(page)).parts).toEqual(first.parts)
  await press('Save as set')
  await page.getByLabel('Set name', { exact: true }).fill('Cove A')
  await press('Save set')
  await expect(button(page, 'Cove A')).toBeVisible()
  expect((await exportHole(page, 'Export Cove A')).parts).toEqual(first.parts.slice(4))
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await press('3D')
  await capture('3d')
  await press('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await capture('test')
  await press('Back to Studio')
  await expect(group).toHaveText('7 selected')
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await press('Course Studio')
  await press('Templates')
  await page.locator('.tile').filter({ hasText: 'The corner' }).click()
  await press('Build sets')
  await press('Cove A')
  await page.mouse.click(450, 375)
  await expect(group).toHaveText('7 selected')
  const second = await exportHole(page)
  expect(second.parts.filter((p) => p.kind === 'cave')).toHaveLength(1)
  expect(second.parts.every((p) => !first.parts.some((q) => q.id === p.id))).toBe(true)
  await press('Build sets')
  await press('Delete Cove A')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(button(page, 'Cove A')).toBeVisible()
  await press('Delete Cove A')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(button(page, 'Cove A')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Touch layers, search, multi-select, drag as a unit, create and distribute a row, undo and redo', async ({
  page,
}, info) => {
  test.setTimeout(470000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const screen = (file: string) =>
    page.screenshot({ path: info.outputPath(file + '.jpg'), quality: 92 })
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await tap('Build sets')
  await screen('sets-phone')
  await tap('Palm island')
  await page.touchscreen.tap(193, 383)
  await tap('Layers')
  const find = page.getByRole('searchbox', { name: 'Find on course' })
  await find.fill('palm')
  await find.press('Enter')
  await tap('Select results · 2')
  await screen('layers-phone')
  await tap('Edit selection')
  await expect(page.locator('.group-summary')).toHaveText('2 selected')
  await tap('Select several')
  await page.mouse.move(32, 223)
  await page.mouse.down()
  await page.mouse.move(330, 565, { steps: 5 })
  await screen('selection')
  await page.mouse.up()
  await expect(page.locator('.group-stamp')).toContainText('6')
  await tap('Done')
  const before = await exportHole(page)
  await page.mouse.move(193, 383)
  await page.mouse.down()
  await page.mouse.move(270, 431, { steps: 5 })
  await page.mouse.up()
  const after = await exportHole(page)
  const origin = before.parts[0],
    end = after.parts[0]
  expect(end.x).toBeGreaterThan(origin.x + 1)
  for (const [i, p] of after.parts.entries()) {
    expect(p.x - before.parts[i].x).toBeCloseTo(end.x - origin.x, 8)
    expect(p.z - before.parts[i].z).toBeCloseTo(end.z - origin.z, 8)
  }
  await tap('Undo')
  expect((await exportHole(page)).parts).toEqual(before.parts)
  await tap('Redo')
  await page.setViewportSize({ width: 844, height: 390 })
  await tap('Layers')
  await expect(find).toHaveValue('palm')
  await screen('layers-side')
  await tap('Select results · 2')
  await tap('Edit selection')
  await expect(page.locator('.group-summary')).toHaveText('2 selected')
  await page.locator('.array-controls summary').tap()
  await tap('Add copies · 6')
  await expect(page.locator('.group-summary')).toHaveText('6 selected')
  await tap('Align X')
  await tap('Distribute Z')
  const row = await exportHole(page)
  expect(row.parts).toHaveLength(12)
  const six = row.parts.slice(-6)
  expect(new Set(six.map((p) => p.x.toFixed(5))).size).toBe(1)
  const z = six.map((p) => p.z).sort((a, b) => a - b)
  for (let i = 2; i < z.length; i++) expect(z[i] - z[i - 1]).toBeCloseTo(z[1] - z[0], 8)
  await page.keyboard.press('Control+a')
  await expect(page.locator('.group-summary')).toHaveText('12 selected')
  await page.keyboard.press('Delete')
  expect((await exportHole(page)).parts).toHaveLength(0)
  await page.keyboard.press('Control+z')
  expect((await exportHole(page)).parts).toHaveLength(12)
  expect(errors).toEqual([])
})
