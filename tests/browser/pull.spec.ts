import { test, expect, type Page } from '@playwright/test'
import { begin, button, strokes } from './flows'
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
  await page.mouse.move(x + 8, target, { steps: 2 })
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
  const yaw = Number.parseFloat(await page.locator('.angle').innerText())
  expect(yaw).toBeGreaterThan(10)
  await drag(page, 0.26)
  await expect(page.locator('.angle')).toHaveText(yaw.toFixed(1) + '°')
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
  const move = { ...start, y: start.y + 105 }
  const cdp = await page.context().newCDPSession(page)
  for (const reason of ['second', 'cancel', 'zero', 'release']) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [move] })
    await expect(value(page)).toHaveText(/%/)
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
  await page.keyboard.press('Escape')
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
