import { test, expect } from '@playwright/test'
import { begin, button, strokes } from './flows'
import { paintedFrames } from '../ball-frame'
import type { Round } from '../../src/rules/match'

test('A 54° diagonal remains a straight line from the grip through the shot in all cameras', async ({
  page,
}, info) => {
  test.setTimeout(290000)
  await page.setViewportSize({ width: 980, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const issues = await begin(page)
  await button(page, 'Quick Play').click()
  const ball = page.locator('[data-ball-pull]')
  await expect(ball).toBeVisible()
  await expect(page.locator('[data-pull],.stats')).toHaveCount(0)
  expect((await page.locator('.on-course-name').boundingBox())!.width).toBeLessThan(3)
  for (const view of [0, 1, 2]) {
    if (view) await page.keyboard.press('c')
    await page.evaluate(paintedFrames)
    const b = (await ball.boundingBox())!
    const x = Math.round(b.x + b.width / 2),
      y = Math.round(b.y + b.height / 2)
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (const n of [1, -1, 2]) {
      const dx = -62 * n,
        dy = 45 * Math.abs(n),
        expected = (Math.atan2(-dx, dy) * 180) / Math.PI
      await page.mouse.move(x + dx, y + dy)
      await page.evaluate(paintedFrames)
      const actual = await ball.evaluate((node) => {
        const grip = node.querySelector<HTMLElement>('.grip-scale')!
        return [
          parseFloat(getComputedStyle(node).getPropertyValue('--shot-heading')),
          parseFloat(grip.style.transform.split('(')[1]),
        ].map((a) => (a * 180) / Math.PI)
      })
      for (const deg of actual) expect(deg).toBeCloseTo(expected, 1)
    }
    await page.screenshot({ path: info.outputPath('54-view-' + view + '.jpg'), quality: 92 })
    if (view !== 2) {
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await expect(strokes(page)).toHaveText('0')
    }
  }
  const heading = parseFloat(await page.locator('.grip-heading').innerText())
  await page.evaluate(() =>
    window.addEventListener(
      'pointerup',
      () =>
        Reflect.set(
          window,
          'lineRelease',
          JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round,
        ),
      { once: true },
    ),
  )
  await page.mouse.up()
  const r = await page.evaluate(() => Reflect.get(window, 'lineRelease') as Round)
  expect(r.serial).toBe(1)
  expect(r.pending!.shot.yaw).toBeCloseTo(heading, 1)
  expect(issues).toEqual([])
})

test('Keyboard only from welcome through a precision putt and on to the next hole', async ({
  page,
}, info) => {
  test.setTimeout(320000)
  await page.setViewportSize({ width: 812, height: 375 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality: 'low',
        language: 'en',
        autoReplay: false,
        reduced: true,
        autoNext: false,
      }),
    ),
  )
  const press = (key: string) => page.keyboard.press(key)
  await page.goto('./')
  await expect(page.locator('.launch .action')).toBeVisible()
  await press('Enter')
  await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 75000 })
  await press('ArrowDown')
  await expect(page.locator('.actions :focus')).toHaveCount(1)
  await press('Enter')
  await expect(strokes(page)).toHaveText('0')
  await press('p')
  await expect(page.locator('.paused-player')).toBeVisible()
  await press('p')
  await expect(strokes(page)).toBeVisible()
  await press('ArrowLeft')
  await press('ArrowRight')
  await press('5')
  await press('Shift+ArrowUp')
  await press('Shift+ArrowRight')
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '50.1')
  await expect(page.locator('.grip-heading')).toHaveText('0.05°')
  await press('Shift+ArrowRight')
  await expect(page.locator('.grip-heading')).toHaveText('0.1°')
  await press('Shift+ArrowLeft')
  await expect(page.locator('.grip-heading')).toHaveText('0.05°')
  await page.screenshot({ path: info.outputPath('keyboard.jpg'), quality: 90 })
  await press('Escape')
  await expect(page.getByRole('meter')).toHaveCount(0)
  await expect(page.locator('.angle')).toHaveText('0.0°')
  await press('8')
  await press('Enter')
  await expect(strokes(page)).toHaveText('1')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  const d = parseFloat(await page.locator('.hole-numbers span').last().innerText())
  const units = Math.round((Math.sqrt(2.08 * d + 1.31) / 8.8) * 1000)
  await press('Home')
  for (let i = 0; i < Math.floor(units / 100); i++) await press('PageUp')
  for (let i = 0; i < Math.floor((units % 100) / 10); i++) await press('ArrowUp')
  for (let i = 0; i < units % 10; i++) await press('Shift+ArrowUp')
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', String(units / 10))
  await press('Enter')
  await expect(button(page, 'Next hole')).toBeVisible({ timeout: 80000 })
  await press('Enter')
  await expect(page.locator('.course-title')).toContainText('West Coast Welcome', { timeout: 75000 })
  await expect(strokes(page)).toHaveText('0')
})
