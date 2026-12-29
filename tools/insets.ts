import { returningProfile } from './test-profile'
import { webkit, expect, type Page } from '@playwright/test'
import { paintedFrames, whiteAtGrip } from '../tests/ball-frame'
import { menuLines } from '../tests/menu'
import { tourSightlines } from '../tests/framing'
import { gripEdges } from '../src/input/edges'
import { button, strokes } from '../tests/browser/flows'

// The harness changes only CSS safe-area values received by this isolated
// page. These are synthetic edge cases, not measurements from an iOS device.
// Each row gives CSS width, height, top, both sides and bottom.
const views = [
  [393, 852, 59, 0, 34],
  [852, 393, 0, 59, 21],
  [375, 812, 44, 0, 34],
  [812, 375, 0, 44, 21],
  [390, 685, 47, 0, 0],
  [844, 328, 0, 47, 0],
  [820, 1180, 24, 0, 20],
  [1180, 820, 24, 0, 20],
]
const out = process.env.OUTPUT ?? '.artifacts/insets'
const issues: string[] = []
let checks = 0
async function inspect(page: Page, phase: string) {
  for (const [width, height, top, side, bottom] of views) {
    await page.setViewportSize({ width, height })
    const key = phase + '-' + width
    if (phase === 'compact' && width === 393) await button(page, 'Stäng').tap()
    if (phase === 'compact' && width === 1180) await button(page, '3D').tap()
    const probe = await page.evaluate(
      async ({ side, top, bottom, welcome }) => {
        for (const [edge, n] of Object.entries({ top, left: side, right: side, bottom }))
          document.documentElement.style.setProperty('--test-' + edge, n + 'px')
        await new Promise<void>((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok()))),
        )
        const fail: string[] = []
        // Check the fixed controls. Scrollable grids and property pages have
        // option buttons which are intentionally outside their scrollports.
        const boxes: { x: number; y: number; r: number; b: number; name: string }[] = []
        for (const el of document.querySelectorAll<HTMLElement>(
          welcome
            ? '.mast a,.mast button,.launch a,.tour-bar a,.tour-bar button'
            : '.guide-link,button,input:not([type=hidden]),select,[data-ball-pull]',
        )) {
          if (
            (el.closest('.tools-panel') && !el.closest('.studio-tabs, .draw-status')) ||
            el.getAttribute('type') === 'file'
          )
            continue
          const { left: x, top: y, right: r, bottom: b, width, height } = el.getBoundingClientRect()
          if (!width || !height) continue
          const name = (el.getAttribute('aria-label') || el.innerText || el.className).slice(0, 20)
          if (width < 43.95 || height < 43.95) fail.push(name + ' small')
          if (
            x < side - 0.6 ||
            r > innerWidth - side + 0.6 ||
            y < top - 0.6 ||
            b > innerHeight - bottom + 0.6
          )
            fail.push(name + ' unsafe ' + [x, y, r, b].map((n) => Math.round(n)))
          for (const q of boxes)
            if (Math.min(q.r, r) - Math.max(q.x, x) > 0.6 && Math.min(q.b, b) - Math.max(q.y, y) > 0.6)
              fail.push(name + ' overlaps ' + q.name)
          if (
            !el.hasAttribute('disabled') &&
            !el.contains(document.elementFromPoint((x + r) / 2, (y + b) / 2))
          )
            fail.push(name + ' blocked')
          boxes.push({ x, y, r, b, name })
        }
        return { fail, checks: boxes.length, area: [innerWidth, innerHeight] }
      },
      { top, bottom, side, welcome: phase === 'welcome' },
    )
    if (probe.area[0] !== width || probe.area[1] !== height) throw Error('wrong viewport')
    checks += probe.checks
    if (!probe.checks) throw Error(key + ' has no controls')
    if (phase === 'home' || phase === 'resume') probe.fail.push(...(await page.evaluate(menuLines)))
    if (phase === 'dial' || phase === 'pull' || phase === 'swing') {
      probe.fail.push(...(await tourSightlines(page)))
    }
    if (phase === 'pull' || phase === 'swing') {
      const ball = page.locator('[data-ball-pull]')
      const b = await ball.boundingBox()
      if (!b) throw Error(key + ' missing ball grip')
      const insets = await ball.evaluate(gripEdges)
      if (
        insets.top !== top ||
        insets.bottom !== bottom ||
        insets.left !== side ||
        insets.right !== side
      )
        probe.fail.push('ball did not receive safe edges ' + JSON.stringify(insets))
      if (Math.min(b.width, b.height) < 44) probe.fail.push('small ball grip')
      const x = b.x + b.width / 2,
        y = b.y + b.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      const reach = await page
        .locator('.grip-scale')
        .evaluate((el) => el.getBoundingClientRect().height)
      if (y + reach > height - bottom - 11.9) probe.fail.push('full power in the home gesture area')
      await page.mouse.move(x, y + reach + 1)
      await expect(page.locator('.grip-value')).toHaveText('100%')
      await page.evaluate(paintedFrames)
      const window = page.locator('.timing-window')
      if (phase === 'swing') {
        await expect(window).toBeVisible()
        const badge = await page.locator('.grip-label').boundingBox()
        if (
          !badge ||
          badge.x < side ||
          badge.x + badge.width > width - side ||
          badge.y < top ||
          badge.y + badge.height > height - bottom
        )
          probe.fail.push('unsafe timing label ' + JSON.stringify(badge))
        if (
          badge &&
          Math.hypot(
            x - Math.max(badge.x, Math.min(x, badge.x + badge.width)),
            y - Math.max(badge.y, Math.min(y, badge.y + badge.height)),
          ) < 20
        )
          probe.fail.push('timing label covers the ball')
        checks += 2
      } else await expect(window).toHaveCount(0)
      const photo = await page.screenshot({
        path: out + '/full-' + key + '.jpg',
        quality: 90,
        scale: 'css',
      })
      const white = await page.evaluate(whiteAtGrip, {
        image: photo.toString('base64'),
        x,
        y: y + reach,
      })
      console.log(key, 'white ball coverage', (100 * white).toFixed(1) + '%', { x, y: y + reach })
      if (white < 0.6) probe.fail.push('ball missing at full pull')
      checks++
      await page.mouse.move(x, y)
      await page.mouse.up()
      await expect(strokes(page)).toHaveText('0')
      checks++
    }
    await page.waitForTimeout(330)
    await page.screenshot({
      path: out + '/' + key + '.jpg',
      quality: 90,
      scale: 'css',
      animations: 'disabled',
    })
    console.log(key, probe.checks, 'controls,', probe.fail.length, 'problems')
    issues.push(...probe.fail.map((f) => key + ' ' + f))
  }
}

// Both the guide and game mount their own transient inline CSS. Treat
// these like external stylesheets, checking each page independently so
// a missing injection cannot hide behind an earlier page's count.
async function inlineInsets(page: Page) {
  const count = await page.evaluate(() => {
    let count = 0
    for (const style of document.querySelectorAll('style')) {
      const css = style.textContent ?? ''
      if (!css.includes('safe-area-inset-')) continue
      style.textContent = css.replace(/env\(safe-area-inset-(top|left|bottom|right)\)/g, (_, edge) => {
        count++
        return 'var(--test-' + edge + ',0px)'
      })
    }
    return count
  })
  if (count < 4) throw Error('Missing inline safe-area rules on ' + page.url())
  return count
}

const b = await webkit.launch()
try {
  const page = await b.newPage({
    viewport: { width: 393, height: 852 },
    locale: 'sv-SE',
    hasTouch: true,
    isMobile: process.platform !== 'linux',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => issues.push(e.message))
  let substitutions = 0
  await page.route(/\.css$/, async (route) => {
    const response = await route.fetch()
    const css = (await response.text()).replace(
      /env\(safe-area-inset-(top|left|bottom|right)\)/g,
      (_, edge) => {
        substitutions++
        return 'var(--test-' + edge + ',0px)'
      },
    )
    await route.fulfill({ response, body: css })
  })
  await page.addInitScript(returningProfile)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ quality: 'low', language: 'sv', autoReplay: false, reduced: true, tips: true }),
    ),
  )
  const url = process.env.GAME_URL || 'http://127.0.0.1:4187/'
  await page.goto(url)
  await page.locator('.launch').waitFor()
  substitutions += await inlineInsets(page)
  await inspect(page, 'welcome')
  if (process.env.WELCOME_ONLY) {
    console.log({ checks, substitutions, errors: issues.length })
    if (!substitutions) throw Error('Missing safe-area rules. Use the production build.')
    if (issues.length) throw Error(issues.join('\n'))
  } else {
    await page.goto(new URL('play/', url).href)
    await button(page, 'Snabbspel').waitFor()
    await expect(page.locator('.screen-mode')).toHaveCount(0)
    substitutions += await inlineInsets(page)
    await inspect(page, 'home')
    await button(page, 'Snabbspel').tap()
    await expect(strokes(page)).toHaveText('0')
    await inspect(page, 'pull')
    await button(page, 'Paus').tap()
    await button(page, 'Inställningar').tap()
    await button(page, 'Styrning').tap()
    await button(page, 'Pendel').tap()
    await button(page, 'Stäng').tap()
    await button(page, 'Fortsätt').tap()
    await inspect(page, 'swing')
    await button(page, 'Paus').tap()
    await button(page, 'Inställningar').tap()
    await button(page, 'Styrning').tap()
    await button(page, 'Kraft + knapp').tap()
    await button(page, 'Stäng').tap()
    await button(page, 'Fortsätt').tap()
    await button(page, 'Slå').waitFor()
    await inspect(page, 'dial')
    await button(page, 'Paus').tap()
    await button(page, 'Huvudmeny').tap()
    await button(page, 'Fortsätt rundan').waitFor()
    await inspect(page, 'resume')
    await button(page, 'Bygg bana').tap()
    await page.locator('.tile').filter({ hasText: 'Första putten' }).tap()
    await button(page, 'Visa hela banan').waitFor()
    await inspect(page, 'studio')
    await inspect(page, 'compact')
    await button(page, 'Mät banan').tap()
    await inspect(page, 'profile')
    await button(page, 'Bollvy').tap()
    await inspect(page, 'lens')
    console.log({ checks, substitutions, errors: issues.length })
    if (substitutions < 10) throw Error('Missing safe-area rules. Use the production build.')
    if (issues.length) throw Error(issues.join('\n'))
  }
} finally {
  await b.close()
}
