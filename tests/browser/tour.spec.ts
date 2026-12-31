import { test, expect, type Page } from '@playwright/test'
import { begin, button } from './flows'
import { compile } from '../../src/course/geometry'
import { normalAngle, tourPlaces } from '../../src/course/model'
import { active, current, seedFor, type Round } from '../../src/rules/match'
import { Navigation } from '../../src/ai/navigation'
import { plan } from '../../src/ai/planner'

// The test driver only observes the public score journal. It drags on the canvas
// and uses the ordinary power slider and strike button for both human seats.
const journal = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.group') ?? '{}').round as Round)
async function human(page: Page, r: Round) {
  const nav = new Navigation(compile(r.holes[r.index]))
  const { shot } = plan(nav, {
    seed: seedFor(r),
    ball: active(r).ball,
    level: 'Master',
    earliest: r.tick + 95,
    person: r.turn,
  })
  const yaw = parseFloat(await page.locator('.angle').innerText())
  let diff = normalAngle(shot.yaw - yaw)
  const { width, height } = page.viewportSize()!
  const x = width * 0.46,
    y = height * 0.4
  const sensitivity = 0.208
  while (Math.abs(diff) > 0.11) {
    const dx = Math.round(Math.sign(diff) * Math.min(Math.abs(diff) / sensitivity, width * 0.32))
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y, { steps: 2 })
    await page.mouse.up()
    diff -= dx * sensitivity
  }
  await page.getByRole('slider', { name: 'Power' }).fill(String(Math.round(1000 * shot.power)))
  await button(page, 'Putt').click()
}

test('Full World Tour with two human seats, one worker and two reloads, real-time UI', async ({
  page,
}, info) => {
  test.setTimeout(1100000)
  await page.setViewportSize({ width: 980, height: 642 })
  const workers: string[] = []
  page.on('worker', (worker) => workers.push(worker.url()))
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
  const errors = await begin(page)
  await button(page, 'World Tour').click()
  await button(page, 'Add player').click()
  await button(page, 'Add player').click()
  await page.getByLabel('Difficulty 3').selectOption('Master')
  await expect(page.locator('.setup-go')).toContainText('9 holes · Par 27')
  await button(page, 'Start tour').click()
  let holes = 0,
    passed = 0,
    fast = false,
    reloadStrike = false,
    reloadPass = false
  const visible = '.handoff,.scoreboard,.dial,.fast-cpu[aria-pressed=false]'
  for (let turn = 0; turn < 240 && holes < 9; turn++) {
    if (fast) await page.locator('.handoff,.scoreboard,.dial').first().waitFor({ timeout: 135000 })
    else await page.locator(visible).first().waitFor({ timeout: 90000 })
    if (await page.locator('.scoreboard').isVisible()) {
      holes++
      await expect(page.locator('.scoreboard tbody tr')).toHaveCount(3)
      for (const row of await page.locator('tbody tr').all()) {
        const td = row.locator('td')
        await expect(td.nth(holes - 1)).toHaveText(/^[1-8][*]?$/)
        const sum = (await td.allInnerTexts()).slice(0, holes).reduce((a, v) => a + parseInt(v), 0)
        await expect(td.nth(9)).toHaveText(String(sum))
      }
      console.log(
        'Finished',
        tourPlaces[holes - 1],
        await page.locator('tbody tr td:nth-of-type(' + holes + ')').allInnerTexts(),
      )
      if (holes === 9) break
      await button(page, 'Next hole').click()
      await expect(page.locator('.scoreboard')).toHaveCount(0)
    } else if (await page.locator('.handoff').isVisible()) {
      passed++
      if (!reloadPass) {
        const before = await journal(page)
        await page.reload()
        // Settling a shot saves the new lie immediately. pagehide may
        // save it again with the scenery clock at the end of the animation.
        const saved = await journal(page)
        expect(saved.seconds).toBeGreaterThanOrEqual(before.seconds)
        expect(saved).toEqual({ ...before, seconds: saved.seconds })
        await button(page, 'Continue round').click()
        await expect(page.locator('.handoff')).toBeVisible()
        const after = await journal(page)
        expect(after).toEqual(saved)
        expect(seedFor(after)).toEqual(seedFor(before))
        reloadPass = true
      }
      await button(page, "I'm ready").click()
    } else if (!fast && (await page.locator('.fast-cpu').isVisible())) {
      await page.locator('.fast-cpu').click()
      fast = true
    } else if (await page.locator('.dial').isVisible()) {
      const r = await journal(page)
      expect(r.index).toBe(holes)
      expect(r.stage).toBe('ready')
      expect(current(r).cpu).toBeUndefined()
      await expect(page.locator('.player b')).toHaveText(current(r).name)
      await expect(page.getByTestId('strokes')).toHaveText(String(active(r).strokes))
      if (active(r).strokes === 0)
        await expect(
          page.locator('.dial input'),
          'fresh power for every new player and hole',
        ).toHaveValue('480')
      if (!r.seats.some((s) => s.strokes)) {
        expect(await page.locator('.toast').count(), 'no previous result on ' + tourPlaces[holes]).toBe(
          0,
        )
        await page.screenshot({ path: info.outputPath(tourPlaces[holes] + '.jpg'), quality: 90 })
      }
      await human(page, r)
      if (!reloadStrike) {
        const pending = await journal(page)
        expect(pending.stage).toBe('moving')
        await page.reload()
        await button(page, 'Continue round').click()
        const restored = await journal(page)
        expect(restored.pending).toEqual(pending.pending)
        expect(restored.seats).toEqual(pending.seats)
        reloadStrike = true
      }
      await expect(page.locator('.dial')).toHaveCount(0)
    }
  }
  expect(holes).toBe(9)
  expect(reloadPass && reloadStrike).toBeTruthy()
  expect(passed).toBeGreaterThanOrEqual(9)
  await expect(button(page, 'Shot of the round')).toBeVisible()
  expect(workers.some((url) => url.includes('worker'))).toBeTruthy()
  await page.screenshot({ path: info.outputPath('final.jpg'), animations: 'disabled', quality: 92 })
  expect(errors).toEqual([])
})
