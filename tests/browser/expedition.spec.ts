import { test, expect, type Page } from '@playwright/test'
import { expeditions } from '../../src/course/catalog'
import { expeditionIds, originalIds } from '../../src/course/model'
import { button, begin, strokes } from './flows'
import { paintedFrames } from '../ball-frame'
import type { Round } from '../../src/rules/match'
const journal = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round as Round)

test('Expedition offers five live previews, a solo start and an ordered saved round', async ({
  page,
}, info) => {
  test.setTimeout(520000)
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
  await expect(pick.locator('option')).toHaveCount(5)
  await expect(page.locator('.setup-go')).toContainText('5 holes · Par 27')
  await expect(page.locator('.seat')).toHaveCount(1)
  expect(loaded).toHaveLength(5)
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
  await go.tap()
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title')).toContainText('Sun Vault')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  expect((await journal(page)).holes.map((h) => h.id)).toEqual(expeditionIds)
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
  expect((await journal(page)).holes.map((h) => h.id)).toEqual(expeditionIds)
  expect(issues).toEqual([])
})

test('All fourteen or just the hard five fit a phone and lead to the selected course', async ({
  page,
}, info) => {
  test.setTimeout(390000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await begin(page)
  await button(page, 'Local Match').tap()
  const pick = page.locator('.select-course select')
  const go = button(page, 'Start match')
  await expect(go).toBeEnabled({ timeout: 90000 })
  await expect(pick.locator('option')).toHaveCount(14)
  await button(page, 'All 14').tap()
  await expect(page.locator('.setup-go')).toContainText('14 holes · Par 54')
  await button(page, 'Hard five').tap()
  await expect(pick.locator('option')).toHaveCount(5)
  await pick.selectOption('13')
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
  expect(r.holes.map((h) => h.id)).toEqual([originalIds[13], ...expeditionIds.slice(0, 4)])
  await page.evaluate(paintedFrames)
  await page.screenshot({ path: info.outputPath('neon-phone.jpg'), quality: 91 })
  expect(issues).toEqual([])
})
