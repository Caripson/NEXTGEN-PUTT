import { test, expect } from '@playwright/test'
import { begin, button, strokes } from './flows'
import type { Round } from '../../src/rules/match'

test('An interrupted match keeps its own revision while Studio edits and restores newer ones', async ({
  page,
}) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1152, height: 740 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        language: 'en',
        quality: 'low',
        controls: 'set',
        autoReplay: false,
        tips: false,
      }),
    ),
  )
  const issues = await begin(page)
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round)
  const putt = async (value: string) => {
    await page.getByRole('slider', { name: 'Power' }).fill(value)
    await button(page, 'Putt').click()
  }
  const title = page.getByLabel('Hole name')
  const state = page.locator('.studio-save')
  await button(page, 'Course Studio').click()
  await page.locator('.tile').filter({ hasText: 'First putt' }).click()
  await expect(state).toContainText('Saved · v1')
  await button(page, 'Back').click()
  await button(page, 'Play First putt').click()
  await putt('160')
  await expect(strokes(page)).toHaveText('1')
  await expect(button(page, 'Putt')).toBeVisible()
  await button(page, 'Pause').click()
  const original = await saved()
  expect(original.holes[0].revision).toBe(1)
  expect(original.seats[0].ball.z).toBeLessThan(-0.75)
  await button(page, 'Main menu').click()

  await button(page, 'Course Studio').click()
  await page.locator('.tile-open').click()
  await title.fill('North wind')
  await title.press('Enter')
  await button(page, 'Environment').click()
  const wind = page.getByLabel('Wind', { exact: true })
  await wind.fill('5')
  await wind.press('Enter')
  await expect(state).toContainText('Saved · v3')
  await page.reload()
  await button(page, 'Continue round').click()
  await expect(page.locator('.course-title b')).toContainText('First putt')
  await expect(strokes(page)).toHaveText('1')
  expect(await saved()).toEqual(original)
  await putt('429')
  await expect(page.getByText('First putt · 2 strokes', { exact: true })).toBeVisible()
  await button(page, 'Main menu').click()

  await button(page, 'Course Studio').click()
  await page.locator('.tile-open').filter({ hasText: 'North wind' }).click()
  await button(page, 'Environment').click()
  await expect(wind).toHaveValue('5')
  await button(page, 'Versions').click()
  await page.locator('.version').filter({ hasText: 'v1' }).click()
  await expect(state).toContainText('Saved · v4')
  await expect(title).toHaveValue('First putt')
  await button(page, 'Environment').click()
  await expect(wind).toHaveValue('0')
  await button(page, 'Undo').click()
  await expect(title).toHaveValue('North wind')
  await expect(wind).toHaveValue('5')
  await expect(state).toContainText('Saved · v5')
  expect(issues).toEqual([])
})
