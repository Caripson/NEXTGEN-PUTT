/** Play from Krabi all the way back to Krabi, in a fresh browser profile.
 * The driver reads the ordinary shot journal and the on-screen controls.
 * No game state, clock, preference or seed is set by the driver. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, webkit, expect } from '@playwright/test'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { compile } from '../src/course/geometry'
import { normalAngle, tourPlaces } from '../src/course/model'
import { titles } from '../src/course/catalog'
import { strokeCount } from '../src/lang/counts'
import { sv } from '../src/lang/sv'
import { active, seedFor, type Round } from '../src/rules/match'
import { nextLie, simulate } from '../src/simulation/physics'
import { deadZone, exponent } from '../src/input/pull'

const {
  GAME_URL = 'http://127.0.0.1:4187/',
  ENGINE = 'webkit',
  OUTPUT = '.artifacts/quick-tour-' + ENGINE,
  CHROMIUM_BIN,
  SOFTWARE_GL,
  WIDTH = '390',
  HEIGHT = '844',
  DPR = '2',
  STEER = '0',
} = process.env
assert.ok(GAME_URL.endsWith('/') && ['chromium', 'webkit'].includes(ENGINE))
const viewport = { width: Number(WIDTH), height: Number(HEIGHT) }
const deviceScaleFactor = Number(DPR)
const errors: string[] = []
const captures: string[] = []
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
      })
const page = await browser.newPage({
  viewport,
  deviceScaleFactor,
  locale: 'sv-SE',
  hasTouch: true,
  reducedMotion: 'no-preference',
})
const journal = () =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.quick') ?? '{}').round as Round | undefined,
  )
const grip = page.locator('[data-ball-pull]')
const report = []
const timeout = 135000

async function snap(key: string) {
  await page.screenshot({ path: join(OUTPUT, key + '.jpg'), quality: 90, scale: 'css', timeout })
  captures.push(key)
}
async function dragTo(yaw: number, power: number) {
  const { width: w, height: h } = viewport
  // For a steering run, leave the last few degrees to the hand on the
  // ball. Read the meter, without inverting the game's steering function.
  const coarse = STEER === '1' ? normalAngle(yaw + (captures.length % 4 < 2 ? 2.8 : -2.8)) : yaw
  const readAim = async () => parseFloat((await page.locator('.angle').innerText()).replace(',', '.'))
  let delta = normalAngle(coarse - (await readAim()))
  const x = Math.round(w * 0.48),
    y = Math.round(h * 0.4)
  while (Math.abs(delta) > 0.105) {
    const dx = Math.round(Math.sign(delta) * Math.min(Math.abs(delta) / 0.208, w * 0.3))
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y, { steps: 2 })
    await page.mouse.up()
    delta -= 0.208 * dx
  }
  await expect
    .poll(async () => Math.abs(normalAngle((await readAim()) - coarse)), { timeout: 15000 })
    .toBeLessThan(0.25)
  // The target angle updates immediately. The shot camera turns smoothly
  // towards it and the player can start pulling during that turn. For this
  // test a vertical pull must start from a settled, straight-ahead view.
  await expect
    .poll(
      () => grip.evaluate((el) => Math.abs(parseFloat(el.style.getPropertyValue('--shot-heading')))),
      { timeout: 15000 },
    )
    .toBeLessThan(0.002)
  await grip.hover({ timeout })
  const box = await grip.boundingBox()
  assert.ok(box && box.width >= 44 && box.height >= 44)
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  const reach = await page.locator('.grip-scale').evaluate((el) => el.getBoundingClientRect().height)
  const end = cy + deadZone + (reach - deadZone) * power ** (1 / exponent)
  assert.ok(end < h && end > cy)
  await page.mouse.move(cx, end, { steps: 4 })
  const visible = await page.locator('.grip-value').innerText()
  const heading = async () =>
    parseFloat((await page.locator('.grip-heading').innerText()).replace(',', '.'))
  const from = await heading()
  if (STEER === '1') {
    let lo = -48,
      hi = 48,
      best = 0,
      miss = Infinity
    while (lo <= hi) {
      const offset = Math.floor((lo + hi) / 2)
      await page.mouse.move(cx + offset, end)
      const error = normalAngle((await heading()) - yaw)
      if (Math.abs(error) < miss) {
        miss = Math.abs(error)
        best = offset
      }
      if (error > 0) lo = offset + 1
      else hi = offset - 1
    }
    await page.mouse.move(cx + best, end)
    assert.equal(await page.locator('.grip-value').innerText(), visible)
  }
  const angle = await heading()
  if (STEER === '1') {
    assert.ok(Math.abs(normalAngle(angle - from)) > 2, `Steering from ${from}° to ${angle}°`)
    assert.ok(Math.abs(normalAngle(angle - yaw)) < 0.32, `Aiming at ${yaw}°, read ${angle}°`)
  }
  const displayed = parseFloat(visible.replace(',', '.'))
  assert.ok(Math.abs(displayed / 100 - power) < 0.035, visible + ' instead of ' + power)
  await page.evaluate(() =>
    window.addEventListener(
      'pointerup',
      () => {
        Reflect.set(
          window,
          'releasedShot',
          JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round,
        )
      },
      { once: true },
    ),
  )
  await page.mouse.up()
  const released = await page.evaluate(() => Reflect.get(window, 'releasedShot') as Round)
  assert.ok(released.pending && released.stage === 'moving')
  assert.ok(Math.abs(released.pending.shot.power * 100 - displayed) < 0.06)
  assert.ok(Math.abs(normalAngle(released.pending.shot.yaw - angle)) < 0.051)
  return { released, from, angle, displayed }
}

try {
  await mkdir(OUTPUT, { recursive: true })
  page.setDefaultTimeout(timeout)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== new URL(GAME_URL).origin)
      errors.push(r.status() + ' ' + r.url())
  })
  await page.goto(new URL('play/', GAME_URL).href, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: sv.quick, exact: true }).tap()
  const ids = new Set<string>()
  for (let i = 0; i <= tourPlaces.length; i++) {
    const at = (i + tourPlaces.length - 1) % tourPlaces.length
    const here = tourPlaces[at]
    const next = i % tourPlaces.length
    await expect(page.locator('.course-title')).toContainText(titles[at], { timeout })
    await grip.waitFor()
    const first = await journal()
    assert.ok(first && first.mode === 'quick' && first.stage === 'ready' && first.serial === 0)
    assert.equal(first.holes[0].id, here)
    assert.equal(active(first).strokes, 0)
    assert.equal(first.players[0].name, sv.player + ' 1')
    assert.ok(!ids.has(first.id))
    ids.add(first.id)
    await expect(page.getByTestId('strokes')).toHaveText('0')
    await snap('tee-' + i + '-' + here)
    if (i === tourPlaces.length) break
    const nav = new Navigation(compile(first.holes[0]))
    const shots = []
    let strokes = 0
    while (strokes < 8) {
      await grip.waitFor()
      const r = await journal()
      assert.ok(r && r.id === first.id && r.stage === 'ready' && r.serial === shots.length)
      assert.equal(active(r).strokes, strokes)
      const seed = seedFor(r)
      const { shot } = plan(nav, {
        seed,
        ball: active(r).ball,
        earliest: r.tick + 120,
        level: 'Master',
        person: r.turn,
      })
      const { released: start, from, angle, displayed } = await dragTo(shot.yaw, shot.power)
      const p = start.pending!
      assert.equal(start.id, first.id)
      assert.equal(start.serial, shots.length + 1)
      assert.equal(p.seed, seed)
      assert.deepEqual(p.from, active(r).ball)
      const result = simulate(compile(r.holes[0]), p.from, p.shot, p.seed)
      assert.notEqual(result.outcome, 'fault')
      strokes = Math.min(8, strokes + (result.outcome === 'water' ? 2 : 1))
      shots.push({
        ...p.shot,
        outcome: result.outcome,
        ...(STEER === '1' ? { grip: { from, angle, displayed } } : {}),
      })
      console.log(here, strokes, result.outcome, p.shot)
      if (result.outcome === 'sunk') {
        await page.locator('.cinema').waitFor()
        await expect(page.locator('.next-hole')).toHaveCount(0)
        break
      }
      if (strokes < 8) {
        await grip.waitFor()
        const after = await journal()
        assert.ok(after && after.id === r.id && active(after).strokes === strokes)
        const dest = result.outcome === 'water' ? p.from : nextLie(result)
        assert.ok(
          Math.hypot(
            active(after).ball.x - dest.x,
            active(after).ball.y - dest.y,
            active(after).ball.z - dest.z,
          ) < 1e-6,
        )
      }
    }
    // Check the card in a single paint window. Several sequential browser
    // round trips may span its entire five-second lifetime on a busy runner.
    await Promise.all([
      expect(page.locator('.finish header')).toContainText(strokeCount(sv, strokes), { timeout }),
      expect(page.locator('.next-photo strong')).toHaveText(titles[next], { timeout }),
      expect(page.locator('.hold-next')).toBeEnabled({ timeout }),
    ])
    await expect(page.locator('.cinema')).toHaveCount(0)
    assert.equal(await journal(), undefined)
    await snap('result-' + here)
    report.push({
      here,
      revision: first.holes[0].revision,
      seed: first.seed,
      shots,
      strokes,
      next: tourPlaces[next],
    })
    assert.deepEqual(errors, [])
    // Leave the result screen alone. Only the game may proceed to the next hole.
  }
  assert.equal(ids.size, tourPlaces.length + 1)
  assert.deepEqual(errors, [])
  const sunk = report.filter((v) => v.shots.at(-1)?.outcome === 'sunk').length
  const info = {
    engine: ENGINE,
    version: browser.version(),
    viewport,
    deviceScaleFactor,
    locale: 'sv-SE',
    input: STEER === '1' ? 'mouse-steer' : 'mouse',
    sunk,
    report,
    errors,
  }
  await writeFile(join(OUTPUT, 'quick-tour.json'), JSON.stringify(info, null, 2) + '\n')
  console.log(
    'Krabi to Krabi',
    report.length,
    'automatic advances,',
    sunk,
    'sunk,',
    captures.length,
    'screenshots',
  )
} catch (error) {
  console.error(errors)
  await snap('failed').catch(() => undefined)
  throw error
} finally {
  await browser.close()
}
