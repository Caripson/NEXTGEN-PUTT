import { test, expect } from '@playwright/test'
import { original } from '../helpers'
import { compile } from '../../src/course/geometry'
import { acceptTurn, commit, createRound, nextHole, settle } from '../../src/rules/match'
import { participant } from '../../src/rules/setup'
import { step } from '../../src/simulation/physics'
import { validateSave } from '../../src/storage/rounds'
import { sv } from '../../src/lang/sv'
import { button } from './flows'

/** Fill an actual journal using ordinary commands. Reload the 216th putt in
 * the browser to exercise the largest legal scorecard on the smallest screen. */
function lastPutt() {
  const h = original('tylosand')
  h.conditions.wind = 0
  const c = compile(h)
  const players = Array.from({ length: 8 }, (_, i) => ({
    ...participant(i, 'Spelare'),
    name: 'Världsmästaren Anna ' + (i + 1),
  }))
  const round = createRound('local', Array(27).fill(h), players, c, 2026)
  for (let i = 0; i < 216; i++) {
    if (round.stage === 'score') nextHole(round, c)
    acceptTurn(round)
    const s = commit(round, c, { yaw: 0, power: 0.64, tick: 120 })!
    if (i === 215) break
    while (s.outcome === 'moving') step(c, s)
    expect(s.outcome).toBe('sunk')
    expect(settle(round, s, round.serial)).toBe(true)
  }
  expect(round.index).toBe(26)
  expect(validateSave(round)).toBe(true)
  return round
}
test('An eight-way tie over 27 holes stays readable and operable on phones', async ({ page }, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript((round) => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'sv', quality: 'low', reduced: true, tips: false, autoReplay: false }),
    )
    localStorage.setItem(
      'ngputt.match.v1.group',
      JSON.stringify({ id: 'group', round, when: Date.now() }),
    )
  }, lastPutt())
  await page.goto('./play/', { waitUntil: 'domcontentloaded' })
  await button(page, sv.resume).click()
  const board = page.locator('.scoreboard')
  await expect(board.locator('tbody tr')).toHaveCount(8, { timeout: 85000 })
  const table = board.locator('.table-scroll')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [980, 642],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(360)
    await page.screenshot({ path: info.outputPath('tie-' + width + '.jpg'), quality: 90 })
    const sizes = await board.evaluate((node) => {
      const scroll = node.querySelector('.table-scroll')!
      return {
        outsideX: node.scrollWidth - node.clientWidth,
        outsideY: node.scrollHeight - node.clientHeight,
        obscuredButtons: Array.from(node.querySelectorAll('button, select')).filter((el) => {
          const b = el.getBoundingClientRect()
          return b.bottom > innerHeight || b.top < 0 || b.height < 44 || b.width < 44
        }).length,
        hiddenColumns: scroll.scrollWidth - scroll.clientWidth,
        clipped: Array.from(node.querySelectorAll('button, tbody th b, td, thead th'))
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent),
      }
    })
    expect.soft(sizes.clipped, 'clipped at ' + width).toEqual([])
    expect.soft(sizes.outsideX).toBeLessThanOrEqual(1)
    expect.soft(sizes.outsideY, 'footer at ' + width).toBeLessThanOrEqual(1)
    expect.soft(sizes.obscuredButtons, 'touch targets at ' + width).toBe(0)
    expect.soft(sizes.hiddenColumns).toBeLessThanOrEqual(1)
    await expect(table.locator('tbody tr').last().locator('td').last()).toHaveText('-27')
  }
  await page.setViewportSize({ width: 320, height: 568 })
  const range = page.getByLabel(sv.choose)
  await expect(range).toHaveValue('26')
  await button(page, sv.previous).tap()
  await expect(range).toHaveValue('25')
  await button(page, sv.nextPreview).tap()
  await expect(range).toHaveValue('26')
  await range.selectOption('0')
  await expect(table.locator('thead th').nth(1)).toHaveText('1')
  await expect(table.locator('tbody tr').first().locator('td').nth(1)).toHaveText('27')
  await button(page, sv.shareWin).tap()
  await expect(button(page, sv.rematch)).toBeVisible()
  await button(page, sv.home).tap()
  await expect(button(page, sv.quick)).toBeVisible()
  expect(errors).toEqual([])
})
