import { test, expect } from '@playwright/test'
import { begin, button, strokes } from './flows'
import type { Round } from '../../src/rules/match'

for (const precise of [true, false]) {
  test(
    'Pendulum releases the angle on the last rendered frame · ' + (precise ? 'centre' : 'late'),
    async ({ page }, info) => {
      test.setTimeout(300000)
      await page.setViewportSize(precise ? { width: 390, height: 844 } : { width: 920, height: 630 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.clock.install()
      const issues = await begin(page)
      await button(page, 'Settings').click()
      await button(page, 'Controls').click({ timeout: 84000 })
      await expect(button(page, 'Pull and release')).toHaveAttribute('aria-pressed', 'true')
      const pick = button(page, 'Pendulum')
      await pick.click()
      await expect(pick).toHaveAttribute('aria-pressed', 'true')
      await page.screenshot({ path: info.outputPath('pendulum-controls.jpg'), quality: 92 })
      await button(page, 'Close').click()
      await button(page, 'Quick Play').click()
      const grip = page.locator('[data-ball-pull]')
      await expect(grip).toBeVisible()
      await grip.click({ trial: true })
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 700)))
      const box = (await grip.boundingBox())!
      const x = Math.round(box.x + box.width / 2),
        y = Math.round(box.y + box.height / 2)
      const timing = grip.locator('.timing-window')
      const charge = async () => {
        await page.mouse.move(x, y)
        await page.mouse.down()
        const reach = await page
          .locator('.grip-scale')
          .evaluate((el) => (el as HTMLElement).offsetHeight)
        await page.mouse.move(x, y + Math.round(0.8 * reach))
        await page.clock.fastForward(34)
        await expect(timing).toBeVisible()
      }
      await charge()
      await page.mouse.move(x, y)
      await page.mouse.up()
      await expect(strokes(page)).toHaveText('0')
      await expect(timing).toHaveCount(0)
      await charge()
      const level = await grip.getAttribute('aria-valuenow')
      expect(Number(level)).toBeGreaterThan(60)
      const phase = async () => Number(await timing.getAttribute('data-phase'))
      expect(await phase()).toBeGreaterThan(0.7)
      for (let i = 0; i < 42; i++) {
        if (precise ? Math.abs(await phase()) < 0.18 : (await phase()) < -0.79) break
        await page.clock.fastForward(36)
      }
      await expect(timing).toHaveAttribute('data-centred', String(precise))
      expect(await grip.getAttribute('aria-valuenow')).toBe(level)
      const heading = Number.parseFloat(await page.locator('.grip-heading').innerText())
      const offset = Number(await timing.getAttribute('data-degrees'))
      if (precise) expect(offset).toBe(0)
      else expect(offset).toBeLessThan(-2)
      expect(heading).toBeCloseTo(offset, 1)
      await page.screenshot({ path: info.outputPath('pendulum-release.jpg'), quality: 93 })
      await page.mouse.up()
      const snapshot = await page.evaluate(
        () => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round,
      )
      expect(snapshot.serial).toBe(1)
      expect(snapshot.pending!.shot.yaw).toBeCloseTo(offset, 6)
      expect(snapshot.pending!.shot.power * 100).toBeCloseTo(Number(level), 1)
      await expect(timing).toHaveCount(0)
      expect(issues).toEqual([])
    },
  )
}
