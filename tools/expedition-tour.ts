/** A real keyboard-only round. The planner suggests a shot from the last
 * durable position. It cannot stop the clock or time the release. Read the
 * command sent by Enter, re-simulate it and check the actual lie or score.
 * Does not set a seed, preference or game state in the page. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit, expect } from '@playwright/test'
import { Navigation } from '../src/ai/navigation'
import { suggest } from './keyboard-caddie'
import { compile } from '../src/course/geometry'
import { expeditionIds, originalIds, normalAngle } from '../src/course/model'
import { active, seedFor, type Round } from '../src/rules/match'
import { nextLie, simulate } from '../src/simulation/physics'
import { paintedFrames } from '../tests/ball-frame'

const {
  ENGINE = 'webkit',
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/expedition-tour-' + ENGINE,
  WIDTH = '960',
  HEIGHT = '640',
  DPR = '1',
} = process.env
const grand = process.env.TOUR === 'grand'
const ids = grand ? originalIds : expeditionIds
const timeout = 165000
const viewport = { width: Number(WIDTH), height: Number(HEIGHT) }
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: process.env.CHROMIUM_BIN,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      })
const page = await browser.newPage({ viewport, deviceScaleFactor: Number(DPR), locale: 'sv-SE' })
const problems: string[] = []
page.setDefaultTimeout(timeout)
page.on('pageerror', (e) => problems.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400 || new URL(r.url()).origin !== new URL(GAME_URL).origin)
    problems.push(r.status() + ' ' + r.url())
})
const journal = () =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group') ?? '{}').round as Round | undefined,
  )
const grip = page.locator('[data-ball-pull]')
const heading = page.locator('.angle')
const score = page.locator('.scoreboard tbody tr')
const press = (key: string) => page.keyboard.press(key)
const readAim = async () => parseFloat((await heading.innerText()).replace(',', '.'))
async function snap(key: string) {
  await page.screenshot({ path: OUTPUT + '/' + key + '.jpg', quality: 90, scale: 'css', timeout })
}
async function aim(yaw: number) {
  // Hold for wide turns and read the actual on-screen angle, since the
  // repeat rate depends on elapsed time. Fine steps are 0.05 degrees.
  for (let turn = 0; turn < 8; turn++) {
    const delta = normalAngle(yaw - (await readAim()))
    const key = delta > 0 ? 'ArrowRight' : 'ArrowLeft'
    if (Math.abs(delta) <= 0.03) return
    if (Math.abs(delta) > 10) {
      await page.keyboard.down(key)
      const stop = Date.now() + 7000
      let left = delta
      while (Date.now() < stop && Math.sign(left) === Math.sign(delta) && Math.abs(left) > 5.5) {
        await page.waitForTimeout(38)
        left = normalAngle(yaw - (await readAim()))
      }
      await page.keyboard.up(key)
    } else if (Math.abs(delta) > 0.24) {
      for (let j = 0; j < Math.round(Math.abs(delta) * 5); j++) await press(key)
    } else {
      for (let j = 0; j < Math.round(Math.abs(delta) * 20); j++) await press('Shift+' + key)
    }
    await page.evaluate(paintedFrames)
  }
  assert.ok(Math.abs(normalAngle(yaw - (await readAim()))) < 0.032, 'Did not reach the requested angle')
}
async function power(ratio: number) {
  const n = Math.max(10, Math.round(1000 * ratio))
  const digit = Math.round(n / 100)
  await press(digit ? String(digit % 10) : 'Home')
  const change = n - 100 * digit
  const key = change < 0 ? 'ArrowDown' : 'ArrowUp'
  for (let j = 0; j < Math.floor(Math.abs(change) / 10); j++) await press(key)
  for (let j = 0; j < Math.abs(change) % 10; j++) await press('Shift+' + key)
  await expect(grip).toHaveAttribute('aria-valuenow', String(n / 10), { timeout: 10000 })
  return n / 1000
}
async function strike() {
  await page.evaluate(() => {
    window.addEventListener(
      'keydown',
      () => {
        Reflect.set(
          window,
          'keyRelease',
          JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round,
        )
      },
      { once: true },
    )
  })
  await press('Enter')
  const fired = await page.evaluate(() => Reflect.get(window, 'keyRelease') as Round)
  assert.ok(fired.pending && fired.stage === 'moving')
  return fired
}
const report = []
try {
  await mkdir(OUTPUT, { recursive: true })
  await page.goto(new URL(grand ? 'play/?tour=grand-tour' : 'play/?expedition', GAME_URL).href)
  await expect(page.locator('.setup-go .primary')).toBeEnabled({ timeout })
  await expect(page.locator('dialog.first-flight')).toBeHidden({ timeout })
  await press('Enter')
  let total = 0
  for (const [index, id] of ids.entries()) {
    await grip.waitFor()
    const first = await journal()
    assert.ok(first && first.index === index && first.stage === 'ready')
    assert.deepEqual(
      first.holes.map((h) => h.id),
      ids,
    )
    assert.equal(active(first).strokes, 0)
    assert.equal(first.players.length, 1)
    assert.equal(
      first.scores[0].reduce((n, s) => n + s.strokes, 0),
      total,
    )
    const course = compile(first.holes[index])
    const nav = new Navigation(course)
    const shots = []
    let strokes = 0
    while (strokes < 8) {
      await grip.waitFor()
      await page.evaluate(paintedFrames)
      const r = await journal()
      assert.ok(
        r && r.id === first.id && r.stage === 'ready' && r.serial === first.serial + shots.length,
      )
      assert.equal(active(r).strokes, strokes)
      await snap(id + '-' + shots.length + '-lie')
      const seed = seedFor(r)
      const shot = suggest(nav, active(r).ball, seed, r.tick)
      await aim(shot.yaw)
      const selected = await power(shot.power)
      if (!strokes) await snap(id + '-charge')
      const start = await strike()
      const p = start.pending!
      assert.equal(start.serial, r.serial + 1)
      assert.equal(p.seed, seed)
      assert.deepEqual(p.from, active(r).ball)
      assert.ok(Math.abs(p.shot.power - selected) < 1e-6)
      assert.ok(Math.abs(normalAngle(p.shot.yaw - shot.yaw)) < 0.037)
      const sim = simulate(course, p.from, p.shot, p.seed)
      assert.notEqual(sim.outcome, 'fault')
      strokes = Math.min(8, strokes + (sim.outcome === 'water' ? 2 : 1))
      shots.push({ ...p.shot, outcome: sim.outcome })
      console.log(id, strokes, sim.outcome, p.shot)
      if (sim.outcome === 'sunk' || strokes === 8) break
      await grip.waitFor()
      const after = await journal()
      assert.ok(after && after.id === r.id && active(after).strokes === strokes)
      const ball = active(after).ball
      const end = sim.outcome === 'water' ? p.from : nextLie(sim)
      assert.ok(Math.hypot(ball.x - end.x, ball.y - end.y, ball.z - end.z) < 1e-6)
    }
    await expect(score).toHaveCount(1, { timeout })
    total += strokes
    await expect(score.locator('td b')).toHaveText(String(total))
    await score.evaluate((el) => Promise.all(el.getAnimations().map((anim) => anim.finished)))
    await snap(id + '-result')
    report.push({ id, seed: first.seed, strokes, shots })
    assert.deepEqual(problems, [])
    // The automatic scorecard advances to the next hole. It must leave the
    // final scorecard open on the final card.
  }
  assert.equal(await journal(), undefined)
  const sunk = report.filter((h) => h.shots.at(-1)?.outcome === 'sunk').length
  const record = {
    engine: ENGINE,
    version: browser.version(),
    viewport,
    input: 'keyboard',
    total,
    sunk,
    report,
    problems,
  }
  await writeFile(OUTPUT + '/results.json', JSON.stringify(record, null, 2) + '\n')
  console.log(grand ? 'Grand Tour' : 'Expedition', sunk, 'holed,', total, 'strokes')
} catch (error) {
  await snap('failure').catch(() => undefined)
  if (problems.length) console.error(problems)
  throw error
} finally {
  await browser.close()
}
