import { test, expect } from '@playwright/test'
import { begin, button, pull, strokes } from './flows'

test('A playoff can survive a reload, show both scorecards and rematch with everyone', async ({
  page,
}) => {
  test.setTimeout(360000)
  const issues = await begin(page)
  const ready = button(page, "I'm ready")
  const table = page.locator('.scoreboard tbody')
  await button(page, 'Local Match').click()
  await page.getByLabel('Difficulty 2').selectOption('human')
  await button(page, 'Add player').click()
  await button(page, 'Start match').click()
  for (let player = 1; player <= 2; player++) {
    await pull(page, 0.574)
    await ready.click()
    await expect(strokes(page)).toHaveText('0')
    expect(await page.locator('.toast').count(), 'no previous result after handoff').toBe(0)
  }
  await pull(page, 0.075)
  await expect(strokes(page)).toHaveText('1')
  await pull(page, 0.574)
  await expect(table.locator('tr')).toHaveCount(3)
  const scores = await table.innerText()
  await button(page, 'Playoff').click()
  await pull(page, 0.574)
  await expect(ready).toBeVisible()
  await page.reload()
  await button(page, 'Continue round').click()
  await ready.click()
  await pull(page, 0.075)
  await expect(strokes(page)).toHaveText('1')
  await pull(page, 0.574)
  await expect(table.locator('tr')).toHaveCount(2)
  await button(page, 'Original scorecard').click()
  expect(await table.innerText()).toBe(scores)
  await button(page, 'Playoff scorecard').click()
  await expect(table.locator('tr')).toHaveCount(2)
  await button(page, 'Rematch').click()
  await expect(strokes(page)).toHaveText('0')
  const count = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round.players.length,
  )
  expect(count).toBe(3)
  expect(issues).toEqual([])
})
