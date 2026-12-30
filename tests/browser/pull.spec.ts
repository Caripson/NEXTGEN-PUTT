import { test, expect, type Page } from '@playwright/test'
import { begin, button, strokes } from './flows'
import { paintedFrames } from '../ball-frame'
import type { Round } from '../../src/rules/match'
import { compile } from '../../src/course/geometry'
import { simulate } from '../../src/simulation/physics'

const handle = (p: Page) => p.locator('[data-ball-pull]')
const value = (p: Page) => p.locator('.grip-value')
const saved = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round)
async function centre(page: Page) {
  const node = handle(page)
  await expect(node).toBeVisible()
  const b = (await node.boundingBox())!
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(64)
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function drag(page: Page, power: number) {
  const { x, y } = await centre(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(value(page)).toBeVisible()
  const size = await page.locator('.grip-scale').evaluate((el) => el.getBoundingClientRect().height)
  const target = y + 9 + (size - 9) * power ** (1 / 1.39)
  await page.mouse.move(x, target, { steps: 2 })
  return { x, y, target }
}

test('Drag the projected ball, cancel safely, then putt once from its previous lie', async ({
  page,
}, info) => {
  test.setTimeout(420000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const issues = await begin(page)
  await button(page, 'Quick Play').tap()
  const zero = await saved(page)
  await handle(page).tap()
  await expect(strokes(page)).toHaveText('0')
  const { x, y } = await drag(page, 0.6)
  await expect(value(page)).toHaveText(/^59|^60/)
  await page.screenshot({ path: info.outputPath('grip.jpg'), quality: 92 })
  await expect(page.locator('.angle')).toHaveText('0.0°')
  await page.mouse.move(x, y + 3)
  await expect(value(page)).toHaveText('Cancel')
  await page.mouse.up()
  for (const reason of ['escape', 'lost', 'cancel', 'rotation', 'background']) {
    await drag(page, 0.32)
    if (reason === 'escape') await page.keyboard.press('Escape')
    if (reason === 'lost')
      await page.evaluate(() =>
        document.body.dispatchEvent(
          new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true }),
        ),
      )
    if (reason === 'cancel')
      await page.evaluate(() =>
        window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })),
      )
    if (reason === 'rotation') await page.setViewportSize({ width: 844, height: 390 })
    if (reason === 'background') await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect(value(page)).toHaveCount(0)
    await page.mouse.up()
    if (reason === 'background') await button(page, 'Resume').click()
    await expect(strokes(page)).toHaveText('0')
    expect((await saved(page)).serial).toBe(0)
  }
  for (const mode of ['Overview', 'Top', 'Shot']) {
    await expect(handle(page)).toBeVisible()
    const old = await handle(page).evaluate((el) => (el as HTMLElement).style.transform)
    await button(page, 'Change camera').click()
    // A user grabs the ball in the newly rendered view. Wait for the
    // renderer to project it, even on an entirely software GL backend.
    await expect
      .poll(() => handle(page).evaluate((el) => (el as HTMLElement).style.transform))
      .not.toBe(old)
    await drag(page, 0.27)
    await expect(value(page), mode).toHaveText(/^2[5678]/)
    await page.keyboard.press('Escape')
    await page.mouse.up()
  }
  await page.mouse.move(300, 141)
  await page.mouse.down()
  await page.mouse.move(365, 141)
  await page.mouse.up()
  const aimLabel = await page.locator('.angle').innerText()
  const yaw = Number.parseFloat(aimLabel)
  expect(yaw).toBeGreaterThan(10)
  await drag(page, 0.26)
  await expect(page.locator('.angle')).toHaveText(aimLabel)
  const chosen = Number.parseFloat(await value(page).innerText())
  await page.evaluate(() =>
    window.addEventListener(
      'pointerup',
      () =>
        Reflect.set(
          window,
          'release',
          JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round,
        ),
      { once: true },
    ),
  )
  await page.mouse.up()
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })))
  const start = await page.evaluate(() => Reflect.get(window, 'release') as Round)
  expect(start.stage).toBe('moving')
  expect(start.serial).toBe(1)
  const { shot, from, seed } = start.pending!
  expect(from).toEqual(zero.seats[0].ball)
  expect(shot.yaw).toBeCloseTo(yaw, 1)
  expect(shot.power * 100).toBeCloseTo(chosen, 1)
  const sim = simulate(compile(start.holes[0]), from, shot, seed)
  await expect(handle(page)).toBeVisible({ timeout: 75000 })
  // Math.sin/cos differ in the last binary digits between JS engines.
  const actual = (await saved(page)).seats[0].ball
  expect(actual).toEqual({
    ...sim.ball,
    x: expect.closeTo(sim.ball.x, 9),
    y: expect.closeTo(sim.ball.y, 9),
    z: expect.closeTo(sim.ball.z, 9),
    q: sim.ball.q.map((axis) => expect.closeTo(axis, 9)),
  })
  expect((await saved(page)).serial).toBe(1)
  expect(issues).toEqual([])
})

test('One-finger ball control handles a second touch, touch cancellation, reversal and release', async ({
  browserName,
  page,
}) => {
  test.skip(browserName !== 'chromium', 'Native multi-touch injection uses the Chromium protocol.')
  test.setTimeout(360000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const issues = await begin(page)
  await button(page, 'Quick Play').tap()
  const start = { ...(await centre(page)), id: 1 }
  const move = { ...start, x: start.x + 36, y: start.y + 105 }
  const cdp = await page.context().newCDPSession(page)
  for (const reason of ['second', 'cancel', 'zero', 'release']) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [move] })
    await expect(value(page)).toHaveText(/%/)
    await expect(page.locator('.grip-heading')).toHaveText(/^-\d/)
    if (reason === 'second')
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [move, { x: 92, y: 201, id: 2 }],
      })
    if (reason === 'zero')
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [start] })
    await cdp.send('Input.dispatchTouchEvent', {
      type: reason === 'cancel' ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    })
    await expect(value(page)).toHaveCount(0)
    await expect(strokes(page)).toHaveText(reason === 'release' ? '1' : '0')
    expect((await saved(page)).serial).toBe(reason === 'release' ? 1 : 0)
    if (reason !== 'release') await expect(page.locator('.angle')).toHaveText('0.0°')
  }
  await cdp.detach()
  expect(issues).toEqual([])
})

test('The welcome green teaches the same pull without writing a match', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#play')
  const ball = page.locator('[data-lab-pull]')
  await ball.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const box = (await ball.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 47)
  await expect(page.locator('.lab-power')).toBeVisible()
  const charge = await page.locator('.lab-power').innerText()
  const heading = page.locator('.lab-sliders input').first()
  await page.mouse.move(x + 55, y + 47)
  await expect(heading).toHaveValue(/^-\d+/)
  await expect(page.locator('.lab-power')).toHaveText(charge)
  await page.mouse.move(x + 62, y + 45)
  const angle = (Math.atan2(-62, 45) * 180) / Math.PI
  // React can commit a pointer move on the next frame, especially in WebKit.
  await expect.poll(async () => Number(await heading.inputValue())).toBeCloseTo(angle, 1)
  const projected = await page.locator('.practice-field').evaluate((el) => {
    const centre = (selector: string) =>
      el.querySelector<SVGGElement>(selector)!.transform.baseVal.getItem(0).matrix
    const a = centre('.practice-lie')
    const b = centre('.practice-draw')
    return (Math.atan2(a.e - b.e, b.f - a.f) * 180) / Math.PI
  })
  expect(projected).toBeCloseTo(angle, 1)
  await page.keyboard.press('Escape')
  await expect(heading).toHaveValue('0')
  await page.mouse.up()
  await expect(page.locator('.lab')).not.toHaveAttribute('data-result', /.+/)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 9 + (844 * 0.28 - 9) * 0.34 ** (1 / 1.39))
  await expect(page.locator('.lab-power')).toHaveText('34%')
  await page.screenshot({ path: info.outputPath('practice.jpg'), quality: 90 })
  await page.mouse.up()
  await expect(page.locator('.lab')).toHaveAttribute('data-result', 'ace')
  expect(await page.evaluate(() => localStorage.getItem('ngputt.match.v1.quick'))).toBeNull()
})

// Inspect the rendered guide in the strip of timber directly ahead of
// the lie. This also catches shader or depth-test regressions that would
// leave the HUD saying 100% but the playing surface blank.
async function litSegments({ png, x, y }: { png: string; x: number; y: number }) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 24
  canvas.height = 175
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 12 - Math.round(x), 215 - Math.round(y))
  const pixels = ctx.getImageData(0, 0, 24, 175).data
  let mint = 0,
    gold = 0,
    coral = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    if (r < 157 && g > 170 && b > 115 && g - r > 58) mint++
    if (r > 230 && g > 178 && b < 116) gold++
    if (r > 222 && g < 133 && r - g > 94) coral++
  }
  return { mint, gold, coral }
}

test('Steer during one mouse pull. The in-world meter fills, reverses and fires at the shown angle and power', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1180, height: 820 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const issues = await begin(page)
  await button(page, 'Quick Play').click()
  const zero = await saved(page)
  const { x, y } = await centre(page)
  const angle = page.locator('.grip-heading')
  const aim = page.locator('.angle')
  const start = async () => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await expect(value(page)).toHaveText('Cancel')
    return page.locator('.grip-scale').evaluate((el) => el.getBoundingClientRect().height)
  }
  const span = await start()
  const to = async (power: number, dx = 0) => {
    const py = y + 9 + (span - 9) * power ** (1 / 1.39) + (power === 1 ? 4 : 0)
    await page.mouse.move(x + dx, py)
    await expect(value(page)).toHaveText(/%/)
    await page.evaluate(paintedFrames)
    const shown = Number.parseFloat(await value(page).innerText())
    const heading = Number.parseFloat(await angle.innerText())
    expect(Math.abs(shown - power * 100)).toBeLessThan(1.1)
    const arcs = await page
      .locator('.grip-levels circle[stroke-dasharray]')
      .evaluateAll((nodes) => nodes.map((el) => parseFloat(el.getAttribute('stroke-dasharray')!)))
    expect(arcs).toHaveLength(4)
    expect(arcs[0] + arcs[1] + arcs[2]).toBeCloseTo(shown, 6)
    expect(arcs[0]).toBeCloseTo(Math.min(60, shown), 6)
    expect(arcs[2]).toBeCloseTo(Math.max(0, shown - 85), 6)
    await expect(aim).toHaveText(await angle.innerText())
    const box = await centre(page)
    expect(box.x).toBeCloseTo(x, 1)
    expect(box.y).toBeCloseTo(y, 1)
    return { shown, heading }
  }
  const sample = async (level: number) => {
    await to(level)
    const shot = await page.screenshot({
      path: info.outputPath('meter-' + Math.round(level * 100) + '.png'),
      scale: 'css',
    })
    return page.evaluate(litSegments, { png: shot.toString('base64'), x, y })
  }
  const soft = await sample(0.18)
  const high = await sample(1)
  const mid = await sample(0.44)
  console.log('Meter pixels', JSON.stringify({ soft, mid, high }))
  expect(soft.mint).toBeGreaterThan(10)
  expect(mid.mint).toBeGreaterThan(soft.mint + 30)
  expect(high.mint).toBeGreaterThan(mid.mint + 15)
  expect(high.gold).toBeGreaterThan(mid.gold + 6)
  expect(high.coral).toBeGreaterThan(mid.coral + 6)
  const left = await to(0.72, 48)
  expect(left.heading).toBeLessThan(-5)
  await page.screenshot({ path: info.outputPath('aim-left.jpg'), quality: 92 })
  const right = await to(0.72, -48)
  expect(right.heading).toBeGreaterThan(5)
  expect(right.shown).toBe(left.shown)
  await page.screenshot({ path: info.outputPath('aim-right.jpg'), quality: 92 })
  expect((await to(0.2, -48)).heading).toBeGreaterThan(right.heading)
  await page.mouse.move(x - 84, y + 2)
  await expect(value(page)).toHaveText('Cancel')
  await expect(aim).toHaveText('0.0°')
  await page.mouse.up()
  expect((await saved(page)).serial).toBe(0)
  await start()
  await to(0.51, -66)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(aim).toHaveText('0.0°')
  await start()
  const final = await to(0.32, 48)
  expect(final.heading).toBeLessThan(left.heading)
  await page.evaluate(() =>
    window.addEventListener(
      'pointerup',
      () =>
        Reflect.set(
          window,
          'release',
          JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round,
        ),
      { once: true },
    ),
  )
  await page.mouse.up()
  const result = await page.evaluate(() => Reflect.get(window, 'release') as Round)
  expect(result.serial).toBe(1)
  expect(result.pending!.from).toEqual(zero.seats[0].ball)
  const { power, yaw } = result.pending!.shot
  expect(yaw).toBeCloseTo(final.heading, 1)
  expect(power * 100).toBeCloseTo(final.shown, 1)
  console.log('Steered putt', JSON.stringify({ final, power, yaw }))
  expect(issues).toEqual([])
})
