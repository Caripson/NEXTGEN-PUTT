import { test, expect, type Page } from '@playwright/test'
import { original } from '../helpers'
import { compile } from '../../src/course/geometry'
import { commit, createRound, settle, type Round } from '../../src/rules/match'
import { participant } from '../../src/rules/setup'
import { step } from '../../src/simulation/physics'
import fixture from '../fixtures/tour.json' with { type: 'json' }
import { begin, button, strokes } from './flows'

function krabi() {
  const hole = original('krabi')
  const c = compile(hole)
  // Match the fixture's ninth-hole wind with a one-hole Quick Play seed.
  const seed = fixture.seed ^ Math.imul(9, 0x236dd) ^ 0x236dd
  const round = createRound('quick', [hole], [participant(0, 'Ada')], c, seed)
  const { shots } = fixture.routes.find((v) => v.route === 'jump')!
  const s = commit(round, c, shots[0])!
  while (s.outcome === 'moving') step(c, s)
  settle(round, s, round.serial)
  commit(round, c, shots[1])
  return round
}
async function resume(page: Page, round: Round, replay = false) {
  await page.addInitScript(
    ({ round, replay }) => {
      const id = round.mode === 'quick' ? 'quick' : 'group'
      const key = 'ngputt.match.v1.' + id
      if (localStorage.getItem(key)) return
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ language: 'en', quality: 'low', autoReplay: replay, reduced: !replay }),
      )
      localStorage.setItem(key, JSON.stringify({ id, when: Date.now(), round }))
    },
    { round, replay },
  )
  const errors = await begin(page)
  await button(page, 'Continue round').tap()
  return errors
}

test('Quick Play counts down after the replay and wraps from Krabi to Tylösand exactly once', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await resume(page, krabi(), true)
  // A tap-in replay may begin and end between two remote locator polls.
  // Inspect each painted frame in the tab and fail immediately if the
  // next-hole card appears before the visible recording or overlaps it.
  const phase = await page.waitForFunction(
    () => {
      const reel = document.querySelector<HTMLElement>('.cinema')
      if (document.querySelector('.next-hole')) return reel ? 'overlap' : 'too early'
      if (!reel || getComputedStyle(reel).visibility !== 'visible') return false
      const box = reel.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && reel.querySelector('.watch-title b')?.textContent
    },
    null,
    { polling: 'raf', timeout: 110000 },
  )
  expect(await phase.jsonValue()).toBe('Ada 1')
  // Let the recorded putt finish naturally. A replay has its own clock.
  await expect(page.locator('.finish')).toContainText('2 strokes', { timeout: 85000 })
  await expect(page.locator('.next-photo')).toContainText('Tylösand')
  await expect(button(page, 'Stay here')).toBeVisible()
  await page.screenshot({ path: info.outputPath('next.jpg'), quality: 90 })
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome', { timeout: 85000 })
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.player b')).toHaveText('Ada 1')
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round)
  const saved = await state()
  expect(saved.holes[0].id).toBe('tylosand')
  expect(saved.serial).toBe(0)
  // Returning from Quick Play keeps this tee resident behind the menu.
  // The next visit can reuse it without loading Krabi in between.
  await button(page, 'Pause').tap()
  await button(page, 'Main menu').tap()
  await expect(page.locator('.spot b')).toHaveText('West Coast Welcome')
  expect((await state()).id).toBe(saved.id)
  await page.reload()
  await button(page, 'Continue round').tap()
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome')
  expect((await state()).id).toBe(saved.id)
  expect(issues).toEqual([])
})

test('Stay on a result, replay the hole and advance manually with the timer disabled', async ({
  page,
}) => {
  test.setTimeout(310000)
  await page.setViewportSize({ width: 568, height: 320 })
  const issues = await resume(page, krabi())
  await expect(button(page, 'Stay here')).toBeVisible({ timeout: 85000 })
  await button(page, 'Stay here').tap()
  await expect(button(page, 'Stay here')).toBeDisabled()
  await page.waitForTimeout(5400)
  await expect(button(page, 'Play again')).toBeVisible()
  await button(page, 'Watch replay').tap()
  await button(page, 'Close').tap()
  await expect(button(page, 'Stay here')).toHaveCount(0)
  await button(page, 'Next hole').tap()
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome')
  await button(page, 'Pause').tap()
  await button(page, 'Settings').tap()
  await page.getByRole('switch', { name: 'Auto-advance to next hole' }).tap()
  await button(page, 'Close').tap()
  await button(page, 'Resume').tap()
  const next = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round,
  )
  // Pagehide saves live play again. Restore this deterministic in-flight
  // shot after that save, on next navigation, without changing preferences.
  next.seed = fixture.seed
  next.tick = 0
  expect(commit(next, compile(next.holes[0]), fixture.routes[0].shots[0])).toBeDefined()
  await page.addInitScript(
    (round) =>
      localStorage.setItem(
        'ngputt.match.v1.quick',
        JSON.stringify({ id: 'quick', when: Date.now() + 100, round }),
      ),
    next,
  )
  await page.reload()
  await button(page, 'Continue round').tap()
  await expect(page.locator('.next-photo')).toContainText('Stockholm', { timeout: 85000 })
  await expect(button(page, 'Stay here')).toHaveCount(0)
  await button(page, 'Play again').tap()
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome')
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})

test('A saved playlist advances to its own next hole, with scores and seed intact', async ({
  page,
}) => {
  test.setTimeout(210000)
  const first = original('tylosand'),
    second = original('kyoto')
  first.conditions.wind = 0
  const c = compile(first)
  const r = createRound('local', [first, second], [participant(0, 'Ada')], c, 2026)
  commit(r, c, { yaw: 0, power: 0.64, tick: 120 })
  const issues = await resume(page, r)
  await expect(page.locator('.scoreboard')).toBeVisible({ timeout: 85000 })
  await expect(page.locator('.next-actions')).toContainText(second.name)
  await expect(page.locator('.course-title')).toContainText(second.name, { timeout: 85000 })
  await expect(strokes(page)).toHaveText('0')
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round as Round,
  )
  expect(after.id).toBe(r.id)
  expect(after.seed).toBe(r.seed)
  expect(after.index).toBe(1)
  expect(after.scores[0]).toEqual([{ strokes: 1, max: false }])
  expect(issues).toEqual([])
})
