import { returningProfile } from './test-profile'
/** Check narrow windows around layout breakpoints without resizing a GPU
 * surface hundreds of times. The live input and pixel tests are separate. */
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium, webkit, type Browser } from '@playwright/test'
import { originalIds } from '../src/course/model'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { tourSightlines } from '../tests/framing'

const {
  ENGINE = 'webkit',
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/phone-' + ENGINE + '.json',
  CHROMIUM_BIN,
} = process.env
assert.ok(ENGINE === 'webkit' || ENGINE === 'chromium')
const views = new Set<string>()
// width, height, top, both sides, bottom. Include points either side
// of panel and first-shot hint layout changes, with simulated insets.
for (const w of [320, 375, 390, 404, 405, 430, 480, 520]) {
  for (const h of [
    550, 580, 609, 612, 634, 659, 679, 680, 681, 682, 720, 750, 799, 819, 820, 821, 822, 898, 900, 901,
    920,
  ]) {
    views.add([w, h, 47, 0, 34].join(','))
  }
}
for (const [w, h, t = 0, s = 0, b = 0] of [
  [320, 460],
  [320, 460, 20],
  [320, 468, 20],
  [320, 500],
  [320, 500, 20, 0, 20],
  [320, 510, 20, 0, 34],
  [320, 520],
  [320, 568],
  [320, 611, 20, 0, 34],
  [340, 510, 34, 0, 21],
  [340, 611, 20, 0, 34],
  [353, 520, 20, 0, 20],
  [353, 611, 44, 0, 34],
  [353, 670],
  [360, 560, 47, 0, 34],
  [371, 770, 44, 0, 34],
  [375, 545, 44, 0, 34],
  [375, 611, 44, 0, 34],
  [375, 615],
  [375, 667],
  [375, 669, 44, 0, 20],
  [375, 640, 44, 0, 34],
  [375, 812, 44, 0, 34],
  [390, 590, 47, 0, 34],
  [390, 606, 47],
  [390, 640],
  [390, 675],
  [390, 680],
  [390, 681],
  [390, 685, 47],
  [390, 685, 47, 0, 34],
  [390, 704, 47, 0, 34],
  [390, 735, 47, 0, 34],
  [390, 844],
  [393, 852, 59, 0, 34],
  [393, 922, 59, 0, 34],
  [402, 668, 47],
  [405, 690, 59, 0, 34],
  [412, 611, 47, 0, 34],
  [412, 888],
  [414, 675, 51, 0, 34],
  [414, 680, 51, 0, 34],
  [414, 681, 51, 0, 34],
  [414, 692, 51, 0, 34],
  [414, 725, 51, 0, 34],
  [428, 707, 52],
  [430, 805, 56, 0, 24],
  [430, 855, 59, 0, 34],
  [445, 844],
  [446, 844],
  [460, 659, 47, 0, 34],
  [480, 790, 47, 0, 34],
  [480, 850],
  [484, 681, 24, 0, 34],
  [500, 844],
  [501, 844],
  [520, 618, 20],
  [520, 714],
  [540, 320],
  [540, 580],
  [540, 714, 20],
  [560, 844],
  [561, 844],
  [568, 320],
  [580, 340],
  [600, 350],
  [600, 620],
  [667, 375],
  [720, 912],
  [721, 900],
  [768, 880, 24, 0, 20],
  [768, 1024],
  [820, 862, 24, 0, 20],
  [820, 1180, 24, 0, 20],
  [840, 550],
  [841, 550],
  [844, 390],
  [844, 328, 0, 47],
  [812, 375, 0, 44, 21],
  [852, 393, 0, 59, 21],
  [760, 527],
  [761, 525],
  [1024, 768],
  [1180, 820, 24, 0, 20],
  [1280, 720],
])
  views.add([w, h, t, s, b].join(','))

// Copy only the first-shot controls and their styles from the actual game.
// The grip position is set by the running renderer, so test its arrow in
// matrix.spec.ts and insets.ts. This isolated copy has no game or WebGL.
async function firstShot(browser: Browser, language: 'sv' | 'en', controls: 'pull' | 'swing' | 'set') {
  const page = await browser.newPage({
    locale: language === 'sv' ? 'sv-SE' : 'en-GB',
    viewport: { width: 390, height: 685 },
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  })
  page.setDefaultTimeout(75000)
  try {
    await page.addInitScript(returningProfile)
    // A Mac WebKit page with hasTouch can still advertise just one contact.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
    })
    await page.addInitScript(
      ({ language, controls }) =>
        localStorage.setItem(
          'ngputt.preferences.v1',
          JSON.stringify({
            quality: 'low',
            language,
            controls,
            tips: true,
            muted: true,
            reduced: true,
          }),
        ),
      { language, controls },
    )
    await page.goto(new URL('play/', GAME_URL).href)
    await page.getByRole('button', { name: language === 'sv' ? sv.quick : en.quick, exact: true }).tap()
    await page.locator('.hud .help').waitFor()
    if (controls === 'set') await page.locator('.dial input').fill('998')
    assert.equal(
      await page.locator('.hud button.screen-mode').count(),
      0,
      'fullscreen offered on a phone',
    )
    return await page.locator('.hud').evaluate((el) => {
      const copy = el.cloneNode(true) as HTMLElement
      copy.querySelector('.ball-grip')?.remove()
      const css = Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
        .join('\n')
      return { hud: copy.outerHTML, css }
    })
  } finally {
    await page.close()
  }
}

const results = [] as { language: string; controls: string; checked: number }[]
const issues: string[] = []
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      })
try {
  for (const language of ['sv', 'en'] as const)
    for (const controls of ['pull', 'swing', 'set'] as const) {
      const { hud, css } = await firstShot(browser, language, controls)
      // The copy contains only markup and CSS. Leave requestAnimationFrame
      // enabled in Chromium so both engines can confirm every viewport.
      const page = await browser.newPage({ hasTouch: true })
      const style = css.replace(
        /env\(safe-area-inset-(top|left|bottom|right)\)/g,
        (_, edge) => 'var(--test-' + edge + ',0px)',
      )
      assert.notEqual(style, css)
      await page.setContent(
        '<!doctype html><html lang="' +
          language +
          '"><head><style>' +
          style +
          '</style></head><body><div id="root">' +
          hud +
          '</div></body></html>',
      )
      await page.evaluate(() => document.fonts.ready)
      const root = page.locator('.hud')
      const result = { language, controls, checked: 0 }
      for (const view of views) {
        const [width, height, top, side, bottom] = view.split(',').map(Number)
        await page.setViewportSize({ width, height })
        await page.evaluate(
          async ({ side, top, bottom, width, height }) => {
            for (const [edge, n] of Object.entries({ top, left: side, right: side, bottom }))
              document.documentElement.style.setProperty('--test-' + edge, n + 'px')
            await new Promise<void>((ok) =>
              requestAnimationFrame(() => requestAnimationFrame(() => ok())),
            )
            if (
              innerWidth !== width ||
              innerHeight !== height ||
              matchMedia('(orientation: portrait)').matches !== height >= width
            )
              throw Error('viewport has not settled')
          },
          { side, top, bottom, width, height },
        )
        for (const hand of ['right', 'left']) {
          const problems = await root.evaluate((el, hand) => {
            el.classList.toggle('left', hand === 'left')
            el.classList.toggle('right', hand === 'right')
            const faults: string[] = []
            const boxes = Array.from(
              el.querySelectorAll('.fine,.dial,.help,.wind,.course-title'),
              (element) => ({ name: element.classList[0], r: element.getBoundingClientRect() }),
            )
            boxes.forEach(({ name, r }, i) => {
              for (const { name: other, r: b } of boxes.slice(i + 1)) {
                if (
                  Math.min(r.right, b.right) - Math.max(r.left, b.left) > 0.5 &&
                  Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 0.5
                )
                  faults.push(name + ' overlaps ' + other)
              }
            })
            for (const button of el.querySelectorAll('button,input,[data-ball-pull]')) {
              const r = button.getBoundingClientRect()
              if (
                r.width < 43.95 ||
                r.height < 43.95 ||
                r.left < -0.5 ||
                r.top < -0.5 ||
                r.right > innerWidth + 0.5 ||
                r.bottom > innerHeight + 0.5
              )
                faults.push(
                  (button.getAttribute('aria-label') || button.className) + ' outside or small',
                )
            }
            return faults
          }, hand)
          problems.push(...(await tourSightlines(page)))
          result.checked++
          for (const message of problems)
            issues.push([view, hand, language, controls, message].join(' '))
        }
      }
      await page.close()
      results.push(result)
      console.log(result, issues.length, 'problems so far')
    }
  const layouts = results.reduce((n, r) => n + r.checked, 0)
  const cameras = layouts * originalIds.length * 3
  const report = {
    engine: ENGINE,
    version: browser.version(),
    layouts,
    cameras,
    results,
    views: Array.from(views, (s) => s.split(',').map(Number)),
    issues,
  }
  mkdirSync(dirname(OUTPUT), { recursive: true })
  writeFileSync(OUTPUT, JSON.stringify(report, null, 2) + '\n')
  console.log({ layouts, cameras, issues: issues.length })
  assert.deepEqual(issues.slice(0, 10), [])
} finally {
  await browser.close()
}
