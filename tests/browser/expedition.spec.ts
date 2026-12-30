import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { expeditions } from '../../src/course/catalog'
import { expeditionIds, originalIds } from '../../src/course/model'
import { button, begin, strokes } from './flows'
import { paintedFrames } from '../ball-frame'
import type { Round } from '../../src/rules/match'
const journal = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round as Round)

test('Expedition offers nine live previews, a solo start and an ordered saved round', async ({
  page,
}, info) => {
  test.setTimeout(880000)
  await page.setViewportSize({ width: 1060, height: 700 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ quality: 'low', language: 'en', reduced: true, autoReplay: false }),
    ),
  )
  const issues = await begin(page)
  const loaded: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/holes/')) loaded.push(req.url())
  })
  await button(page, 'Expedition').tap()
  const pick = page.locator('.select-course select')
  const go = button(page, 'Start Expedition')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await expect(pick.locator('option')).toHaveCount(9)
  await expect(page.locator('.setup-go')).toContainText('9 holes · Par 45')
  await expect(page.locator('.seat')).toHaveCount(1)
  expect(loaded).toHaveLength(9)
  for (const [i, id] of expeditionIds.entries()) {
    if (i) await pick.selectOption(String(i))
    const entry = expeditions[id]
    await expect(go).toBeEnabled({ timeout: 90000 })
    await expect(page.locator('canvas#world')).toHaveAttribute('aria-label', entry.name)
    await expect(page.locator('.preview-facts')).toContainText('≈ ' + entry.metres + ' m')
    await expect(page.locator('.preview-box p')).not.toBeEmpty()
    await page.evaluate(paintedFrames)
    await page.screenshot({ path: info.outputPath(id + '.jpg'), quality: 90 })
  }
  // Start on 16 after inspecting the whole route. Preserve the chosen
  // starting hole, the original flag numbers and the other eight stops.
  await pick.selectOption('6')
  const ordered = [...expeditionIds.slice(6), ...expeditionIds.slice(0, 6)]
  await expect(go).toBeEnabled({ timeout: 90000 })
  await go.tap()
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title')).toContainText(expeditions['cenote-dive'].name)
  await expect(page.locator('.course-title strong:not([data-testid])')).toHaveText('16')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  expect((await journal(page)).holes.map((h) => h.id)).toEqual(ordered)
  await page.evaluate(paintedFrames)
  await page.screenshot({ path: info.outputPath('tee.jpg'), quality: 90 })
  await page.keyboard.press('c')
  await page.evaluate(paintedFrames)
  await page.screenshot({ path: info.outputPath('overview.jpg'), quality: 90 })
  await page.keyboard.press('r')
  await page.keyboard.press('3')
  await page.keyboard.press('Enter')
  await expect(strokes(page)).toHaveText('1', { timeout: 90000 })
  await page.reload()
  await button(page, 'Continue round').tap()
  await expect(strokes(page)).toHaveText('1')
  await expect(page.locator('.course-title strong:not([data-testid])')).toHaveText('16')
  expect((await journal(page)).holes.map((h) => h.id)).toEqual(ordered)
  expect(issues).toEqual([])
})

test('All eighteen or just the hard nine fit a phone and lead to the selected course', async ({
  page,
}, info) => {
  test.setTimeout(390000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await begin(page)
  await button(page, 'Local Match').tap()
  const pick = page.locator('.select-course select')
  const go = button(page, 'Start match')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await expect(pick.locator('option')).toHaveCount(18)
  await button(page, 'All 18').tap()
  await expect(page.locator('.setup-go')).toContainText('18 holes · Par 72')
  await button(page, 'Hard nine').tap()
  await expect(pick.locator('option')).toHaveCount(9)
  await pick.selectOption('13')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await button(page, 'All 18').tap()
  await expect(pick).toHaveValue('13')
  await button(page, 'Hard nine').tap()
  await expect(pick).toHaveValue('13')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await expect(page.locator('canvas#world')).toHaveAttribute('aria-label', 'Neon Cascade')
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [568, 320],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(paintedFrames)
    await expect(go).toBeInViewport({ ratio: 0.99 })
    await expect(pick).toBeInViewport({ ratio: 0.99 })
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll('.preview-box,.configuration,.setup-go')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    )
    expect.soft(bad, width + 'px').toEqual([])
    await page.screenshot({ path: info.outputPath('setup-' + width + '.jpg'), quality: 90 })
  }
  await go.tap()
  await expect(page.locator('.course-title')).toContainText('Neon Cascade')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  const r = await journal(page)
  expect(r.holes.map((h) => h.id)).toEqual([...originalIds.slice(13), ...expeditionIds.slice(0, 4)])
  await page.evaluate(paintedFrames)
  await page.screenshot({ path: info.outputPath('neon-phone.jpg'), quality: 91 })
  expect(issues).toEqual([])
})

test('The welcome gallery links to the nine correct matches and editable copies', async ({
  page,
}, info) => {
  test.setTimeout(1270000)
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('response', (resp) => {
    if (resp.status() >= 400) issues.push(resp.url())
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality: 'low',
        language: 'en',
        reduced: true,
        muted: true,
      }),
    ),
  )
  const selection = page.locator('#expedition')
  await page.setViewportSize({ width: 1320, height: 840 })
  await page.goto('./#expedition')
  await expect(selection.locator('a.action')).toHaveAttribute('href', /play\/?\?expedition$/)
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    selection.locator('a[download]').click(),
  ])
  const group = readCourse(await readFile(await file.path(), 'utf8'))
  expect(group.holes.map((h) => h.id)).toEqual([...expeditionIds])
  for (const [i, id] of expeditionIds.entries()) {
    const entry = expeditions[id]
    const pick = selection.getByRole('button', { name: entry.name })
    await pick.focus()
    await pick.press('Enter')
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await expect(selection.locator('h3')).toHaveText(entry.name)
    await selection.locator('img').evaluate((img) => (img as HTMLImageElement).decode())
    await selection.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    if (i === 0 || i === 3)
      await page.screenshot({ path: info.outputPath(id + '-cover.jpg'), quality: 91 })
    await selection.getByRole('button', { name: 'Course map', exact: true }).click()
    await expect(selection.locator('img')).toHaveAttribute('src', new RegExp(id + '-plan'))
    await selection.locator('img').evaluate((img) => (img as HTMLImageElement).decode())
    await selection.getByRole('button', { name: 'Tee view' }).click()
    const link = selection.locator('a[href*="?match="]')
    await expect(link).toHaveAttribute('href', new RegExp('play/\\?match=' + id + '$'))
    await link.click()
    await expect(button(page, 'Start match')).toBeEnabled({ timeout: 95000 })
    await expect(page.locator('canvas#world')).toHaveAttribute('aria-label', entry.name)
    await page.goto('./#expedition')
    await pick.tap()
    const edit = selection.locator('a[href*="?studio="]')
    await expect(edit).toHaveAttribute('href', new RegExp('play/\\?studio=' + id + '$'))
    await edit.tap()
    const exporter = button(page, 'Export')
    await expect(exporter).toBeVisible({ timeout: 95000 })
    const [download] = await Promise.all([page.waitForEvent('download'), exporter.tap()])
    const copy = readCourse(await readFile(await download.path(), 'utf8')).holes[0]
    expect(copy.id).not.toBe(id)
    expect(copy.parts).toEqual(group.holes[i].parts)
    expect(copy.conditions).toEqual(group.holes[i].conditions)
    await page.setViewportSize(i === 2 ? { width: 390, height: 844 } : { width: 1320, height: 840 })
    await page.goto('./#expedition')
  }
  await selection.locator('a.action').click()
  await expect(button(page, 'Start Expedition')).toBeEnabled({ timeout: 95000 })
  expect(issues).toEqual([])
})

test('The Grand Tour opens from the welcome page as one uninterrupted eighteen-hole event', async ({
  page,
}) => {
  test.setTimeout(280000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await begin(page)
  await page.goto('./#expedition')
  await page.locator('#expedition .voyage-grand').click()
  const go = button(page, 'Play 18 holes')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await expect(page.locator('.setup-go')).toContainText('18 holes · Par 72')
  await expect(page.locator('.select-course option')).toHaveCount(18)
  await expect(page.locator('.seat')).toHaveCount(1)
  await go.press('Enter')
  await expect(page.locator('[data-ball-pull]')).toBeVisible({ timeout: 90000 })
  const saved = await journal(page)
  expect(saved.mode).toBe('tour')
  expect(saved.holes.map((h) => h.id)).toEqual(originalIds)
  expect(saved.holes.map((h) => h.conditions.place)).toEqual([
    ...new Set(saved.holes.map((h) => h.conditions.place)),
  ])
  expect(issues).toEqual([])
})
