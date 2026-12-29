import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { defaults, envelope, part, type Hole } from '../../src/course/model'
import { WATER } from '../../src/course/geometry'
import { readCourse, writeCourse } from '../../src/course/format'
import { begin, button, pull, strokes } from './flows'

test('Ordered round export, fresh import, eight seats, six CPU levels and shared-device start', async ({
  page,
}, info) => {
  test.setTimeout(400000)
  const errors = await begin(page)
  await button(page, 'Local Match').tap()
  await button(page, 'Three holes').tap()
  await expect(page.locator('.setup-panel footer')).toContainText('3 holes')
  await button(page, 'Nine holes').tap()
  await expect(page.locator('.setup-panel footer')).toContainText('27')
  await button(page, 'Custom').tap()
  const select = page.getByLabel('Choose a hole')
  for (const id of ['8', '0', '6']) {
    await select.selectOption(id)
    await button(page, 'Add hole').tap()
  }
  await button(page, 'Move up 2').tap()
  await page.getByLabel('List name').fill('Postcards')
  await page.getByLabel('List name').press('Enter')
  await button(page, 'Save list').tap()
  await expect(page.getByRole('status')).toContainText('Playlist saved')
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  const text = await readFile(await file.path(), 'utf8')
  const saved = readCourse(text)
  expect(saved.holes.map((h) => h.id)).toEqual(['tylosand', 'krabi', 'kyoto'])
  await button(page, 'Back').tap()
  await button(page, 'Course Studio').tap()
  await page.locator('input[type=file]').setInputFiles({
    name: file.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  const lists = page.locator('.tile').filter({ hasText: 'Postcards' })
  await expect(lists).toHaveCount(2)
  await lists.first().getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.locator('.queue-row')).toHaveCount(3)
  await button(page, '2. Last Light').tap()
  await expect(page.locator('.preview-facts')).toContainText('Krabi')
  await button(page, '1. West Coast Welcome').tap()
  for (let i = 0; i < 6; i++) await button(page, 'Add player').click()
  await expect(page.locator('.seat')).toHaveCount(8)
  for (const [i, level] of ['Rookie', 'Casual', 'Club', 'Pro', 'Expert', 'Master'].entries()) {
    await page.getByLabel('Difficulty ' + (i + 2)).selectOption(level)
  }
  for (const i of [1, 8]) await page.getByLabel('Difficulty ' + i).selectOption('Club')
  const play = button(page, 'Start match')
  await expect(play).toBeDisabled()
  await expect(page.getByText('At least one person must play.')).toBeVisible()
  await page.getByLabel('Difficulty 1').selectOption('human')
  await page.getByLabel('Difficulty 8').selectOption('human')
  await page.screenshot({ path: info.outputPath('eight.jpg'), quality: 80 })
  await play.tap()
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome')
  const journal = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round,
  )
  expect(journal.holes.map((h: Hole) => h.name)).toEqual(saved.holes.map((h) => h.name))
  expect(journal.players).toHaveLength(8)
  expect(errors).toEqual([])
})

test('An imported route runs below a bridge, through a low tunnel and into the cup', async ({
  page,
}, info) => {
  const errors = await begin(page)
  const h: Hole = {
    name: 'Passage',
    id: 'lower',
    revision: 1,
    par: 2,
    conditions: { ...defaults('tylosand'), wind: 0 },
    parts: [
      part('tee', 'start'),
      { ...part('straight', 'mat', 0, 2), length: 4, walls: 7 },
      { ...part('bridge', 'over', -3, 0, 1.04, 90), length: 6, width: 3.2 },
      { ...part('tunnel', 'shade', 0, -2), length: 3.5, height: 0.95 },
      { ...part('straight', 'end', 0, -5.5), length: 4.7, walls: 11 },
      part('cup', 'pin', 0, -8.7),
    ],
  }
  await button(page, 'Course Studio').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'passage.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await button(page, 'Play Passage').click()
  await expect(strokes(page)).toHaveText('0')
  await page.waitForTimeout(700)
  await page.screenshot({ path: info.outputPath('bridge.jpg'), quality: 92 })
  await pull(page, 0.287)
  await expect(strokes(page)).toHaveText('1')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await page.waitForTimeout(620)
  await page.screenshot({ path: info.outputPath('tunnel.jpg'), quality: 92 })
  const remaining = parseFloat(await page.locator('.hole-numbers span').last().innerText())
  expect(remaining).toBeLessThan(6.6)
  expect(remaining).toBeGreaterThan(3.2)
  await pull(page, Math.sqrt(2.08 * remaining + 1.31) / 8.8)
  await expect(button(page, 'Play again')).toBeVisible()
  expect(errors).toEqual([])
})

test('A shoreline green imported just above sea level keeps its cup playable', async ({
  page,
}, info) => {
  const errors = await begin(page)
  const y = WATER + 0.065
  const h: Hole = {
    name: 'Spring tide',
    id: 'shore',
    revision: 1,
    par: 2,
    conditions: { ...defaults('tylosand'), wind: 0 },
    parts: [
      part('tee', 'start', 0, 0, y),
      { ...part('straight', 'mat', 0, 1.8, y), length: 7, width: 2.4, walls: 15 },
      part('cup', 'pin', 0, -4, y),
    ],
  }
  await button(page, 'Course Studio').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'shore.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await button(page, 'Spring tide').click()
  await button(page, 'Playtest').click()
  await expect(strokes(page)).toHaveText('0')
  await page.waitForTimeout(650)
  await page.screenshot({ path: info.outputPath('shore.jpg'), quality: 92 })
  await pull(page, 0.35)
  await expect(page.getByText('Spring tide · 1 stroke', { exact: true })).toBeVisible()
  await expect(button(page, 'Play again')).toBeVisible()
  await button(page, 'Back to Studio').click()
  await expect(page.locator('.proof-tag')).toContainText('Verified')
  expect(errors).toEqual([])
})
