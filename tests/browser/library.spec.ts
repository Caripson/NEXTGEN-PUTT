import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse, writeCourse } from '../../src/course/format'
import { begin, button, strokes } from './flows'

/** Content may be outside the scrollport, but never cropped by its own card. */
async function checkCards(page: Page) {
  const clipped = await page.locator('.library-grid').evaluate((grid) => {
    const issues: string[] = []
    const panel = grid.closest('.library-panel')!
    for (const zone of [grid, panel, panel.querySelector('.tabs')!]) {
      if (zone.scrollWidth > zone.clientWidth + 1) issues.push('horizontal overflow ' + zone.className)
    }
    const nodes = grid.querySelectorAll('.tile, .tile-open, .tile-title, .tile-actions, .tile small')
    for (const node of nodes) {
      if (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1)
        issues.push('overflow ' + node.className + ' · ' + node.textContent?.slice(0, 40))
    }
    for (const node of panel.querySelectorAll(
      'button, .thumb, .new-thumb, .tile-title, .tile strong',
    )) {
      const rect = node.getBoundingClientRect()
      if (node.tagName === 'BUTTON' && (rect.width < 43.99 || rect.height < 43.99))
        issues.push('small ' + (node.getAttribute('aria-label') ?? node.textContent))
      const owner = node.closest('.tile')
      if (!owner) continue
      const card = owner.getBoundingClientRect()
      if (
        rect.left < card.left - 1 ||
        rect.top < card.top - 1 ||
        rect.right > card.right + 1 ||
        rect.bottom > card.bottom + 1
      )
        issues.push('cropped ' + node.className)
      if (node.matches('.tile-title, .tile strong') && rect.height < 12) issues.push('missing title')
    }
    for (const card of grid.querySelectorAll('.tile-open')) {
      const title = card.querySelector('.tile-title')!.getBoundingClientRect()
      const meta = document
        .getElementById(card.getAttribute('aria-describedby')!)!
        .getBoundingClientRect()
      const actions = card.parentElement!.querySelector('.tile-actions')!.getBoundingClientRect()
      if (meta.top < title.bottom - 1 || meta.bottom > actions.top + 1 || meta.height < 10)
        issues.push('overlap between title, description and actions')
    }
    return issues
  })
  expect(clipped, JSON.stringify(page.viewportSize())).toEqual([])
}

test('Full Studio library keeps long titles, thumbnails and all five actions usable after rotation', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  const issues = await begin(page)
  await button(page, 'Course Studio').tap()
  await expect(page.locator('.library-panel')).not.toContainText('.ngputt.json')
  await expect(button(page, 'Import')).toHaveAccessibleDescription(/\.ngputt\.json.*27 holes.*2 MiB/)
  const grid = page.locator('.library-grid')
  const tab = (label: string) =>
    page.locator('.library-tabs').getByRole('button', { name: label, exact: true })
  const data = readCourse(await readFile('public/examples/world-tour.ngputt.json', 'utf8'))
  data.holes.push(
    ...data.holes
      .slice(0, 7)
      .map((h, i) => ({ ...h, name: i === 0 ? 'W'.repeat(64) : 'Workshop ' + i })),
  )
  await page.locator('input[type=file]').setInputFiles({
    name: 'workshop.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(data)),
  })
  await expect(page.getByRole('status')).toContainText('Imported · 16')
  await checkCards(page)
  await tab('My holes').tap()
  await expect(page.locator('.tile-title')).toHaveCount(16)
  await expect(page.locator('.tile-actions button')).toHaveCount(16 * 5)
  const named = button(page, 'W'.repeat(64))
  await expect(named).toHaveText('W'.repeat(64))
  await expect(named).toHaveAccessibleDescription('Draft · v1 · Par 2')
  const plans = page.locator('.tile-open img.thumb')
  await expect(plans).toHaveCount(16)
  const sizes = await plans.evaluateAll(async (images: HTMLImageElement[]) => {
    await Promise.all(images.map((img) => img.decode()))
    return images.map((img) => [img.naturalWidth, img.naturalHeight])
  })
  expect(sizes).toEqual(Array(16).fill([384, 216]))
  for (const [width, height] of [
    [1180, 820],
    [820, 1180],
    [390, 844],
    [844, 390],
    [568, 320],
    [667, 375],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await checkCards(page)
    if (width === 1180 || width === 390)
      await page.screenshot({ path: info.outputPath('library-' + width + '.jpg') })
  }
  const last = grid.locator('.tile').last()
  const quick = last.locator('.solid-icon')
  await quick.scrollIntoViewIfNeeded()
  await expect(quick).toBeInViewport({ ratio: 0.99 })
  await expect.poll(() => grid.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await tab('Templates').tap()
  await expect(grid.locator('button.tile').first()).toBeInViewport()
  await checkCards(page)
  await tab('Original holes').tap()
  await expect(grid.locator('.tile')).toHaveCount(18)
  await checkCards(page)
  await tab('Playlists').tap()
  await checkCards(page)
  await tab('My holes').tap()
  const target = await last.locator('.tile-title').innerText()
  await quick.tap()
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title b')).toContainText(target.trim())
  expect(issues).toEqual([])
})
