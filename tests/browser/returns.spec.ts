import { test, expect, type Page } from '@playwright/test'
import { template } from '../../src/editor/templates'
import { compile, R } from '../../src/course/geometry'
import { part, direction, normalAngle } from '../../src/course/model'
import { inSweep } from '../../src/course/sweep'
import { commit, createRound, type Round } from '../../src/rules/match'
import { participant } from '../../src/rules/setup'
import { validateSave } from '../../src/storage/rounds'
import { begin, button, strokes } from './flows'

const snapshot = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round as Round)
test('Second putt follows a U-turn after a spinner, a handoff and a reload', async ({ page }, info) => {
  test.setTimeout(360000)
  const hole = template('North again', 'u')
  hole.parts.push({
    ...part('turnstile', 'crosswind', 0, -2),
    length: 1.55,
    height: 0.37,
    phase: 0,
    speed: 94,
  })
  const c = compile(hole)
  const r = createRound('local', [hole], [participant(0, 'Alva'), participant(1, 'Johan')], c, 312)
  // Interrupt a real stroke at a fixed phase that leaves the ball at rest
  // inside the sweep. The game replays its command and settles it once.
  expect(commit(r, c, { yaw: 0, power: 0.18, tick: 0 })).toBeDefined()
  expect(validateSave(r)).toBe(true)
  await page.setViewportSize({ width: 820, height: 610 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript((saved) => {
    const key = 'ngputt.match.v1.group'
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ id: 'group', round: saved, when: Date.now() }))
    const notices: string[] = []
    Reflect.set(window, 'observedToasts', notices)
    new MutationObserver(() => {
      const now = document.querySelector('.toast')?.textContent
      if (now && !notices.includes(now)) notices.push(now)
    }).observe(document, { subtree: true, childList: true })
  }, r)
  const issues = await begin(page)
  const ready = button(page, "I'm ready")
  await button(page, 'Continue round').click()
  await expect(ready).toBeVisible({ timeout: 95000 })
  const opening = await snapshot(page)
  const safe = opening.seats[0].ball
  expect(opening.turn).toBe(1)
  expect(opening.seats[0].strokes).toBe(1)
  expect(safe.z).toBeLessThan(-0.98)
  expect(safe.z).toBeGreaterThan(-1.06)
  expect(inSweep(c, safe, R * 0.96)).toBe(false)
  expect((await page.evaluate(() => Reflect.get(window, 'observedToasts'))).join(' ')).toContain(
    'Free drop',
  )
  await ready.click()
  await expect(strokes(page)).toHaveText('0')
  await page.keyboard.press('1')
  await page.keyboard.press('Enter')
  await expect(ready).toBeVisible({ timeout: 95000 })
  await page.reload()
  await button(page, 'Continue round').click()
  await expect(page.getByRole('heading', { name: 'Alva' })).toBeVisible()
  await ready.click()
  await expect(strokes(page)).toHaveText('1')
  const angle = page.locator('.fine .angle')
  await expect(angle).toBeVisible()
  const yaw = Number.parseFloat(await angle.innerText())
  expect(Math.abs(yaw)).toBeLessThan(12)
  expect(Math.abs(normalAngle(yaw - direction(safe, c.cup)))).toBeGreaterThan(100)
  expect((await snapshot(page)).seats[0].ball).toEqual(safe)
  await page.screenshot({ path: info.outputPath('return-to-spinner.jpg'), quality: 94 })
  // A 1% tap travels millimetres. It cannot inherit the moving blade's
  // velocity at launch or change another player's lie.
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(ready).toBeVisible({ timeout: 95000 })
  const after = await snapshot(page)
  expect(after.serial).toBe(3)
  expect(after.seats.map((s) => s.strokes)).toEqual([2, 1])
  const end = after.seats[0].ball
  expect(Math.hypot(safe.x - end.x, safe.z - end.z)).toBeLessThan(0.009)
  expect(inSweep(c, end)).toBe(false)
  expect(issues).toEqual([])
})
