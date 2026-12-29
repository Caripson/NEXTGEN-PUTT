import { returningProfile } from './test-profile'
/** Capture live cameras in the built game. No test hooks in the game runtime. */
import { mkdirSync, readFileSync } from 'node:fs'
import { webkit, chromium } from '@playwright/test'
import { originalIds, envelope, type Hole, type OriginalId } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { paintedFrames } from '../tests/ball-frame'
import { readHud } from '../src/ui/hudLayout'
import { obstructed } from '../tests/framing'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { original } from '../tests/helpers'
import { changedStudioPixels } from './studio-frames'

const {
  COURSE,
  WIDTH,
  HEIGHT,
  DETAIL,
  GAME_URL,
  OUTPUT,
  CHROMIUM_BIN,
  SOFTWARE_GL,
  ENGINE,
  ONLY,
  LANGUAGE,
  STUDIO,
  GUIDE,
  DUSK,
  TOP,
  CONTROLS,
  SIDE,
  TIPS,
} = process.env
const subjects = COURSE ? readCourse(readFileSync(COURSE, 'utf8')).holes : originalIds
const out = OUTPUT ?? (COURSE ? '.artifacts/course-gallery' : '.artifacts/gallery')
const width = Number(WIDTH ?? 1120),
  height = Number(HEIGHT ?? 680)
const language = LANGUAGE === 'sv' ? 'sv' : 'en'
const t = language === 'sv' ? sv : en
const controls = CONTROLS === 'set' ? 'set' : 'pull'
mkdirSync(out, { recursive: true })
const browser =
  ENGINE === 'chromium'
    ? await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
      })
    : await webkit.launch()
const page = await browser.newPage({
  viewport: { width, height },
  locale: language === 'sv' ? 'sv-SE' : 'en-GB',
  hasTouch: true,
})
page.setDefaultTimeout(75000)
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
await page.addInitScript(returningProfile)
await page.addInitScript(
  (settings) => localStorage.setItem('ngputt.preferences.v1', JSON.stringify(settings)),
  {
    quality: DETAIL ?? 'medium',
    language,
    controls,
    side: SIDE === 'left' ? 'left' : 'right',
    tips: !!TIPS,
    autoReplay: false,
    muted: true,
  },
)
const button = (name: string) => page.getByRole('button', { name, exact: true })
async function capture(name: string) {
  await page.evaluate(paintedFrames)
  await page.waitForTimeout(800)
  const image = await page.screenshot({ path: out + '/' + name + '.jpg', quality: GUIDE ? 86 : 92 })
  if (name === 'menu') {
    // The title and buttons can appear even on a failed or late GL frame.
    // Sample the composited sky and pier, clear of the desktop controls.
    const range = await page.evaluate(async (jpg) => {
      const photo = new Image()
      photo.src = 'data:image/jpeg;base64,' + jpg
      await photo.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 40
      canvas.height = 30
      const ctx = canvas.getContext('2d')!
      const w = photo.naturalWidth,
        h = photo.naturalHeight
      ctx.drawImage(photo, 0.54 * w, 0.18 * h, 0.37 * w, 0.48 * h, 0, 0, 40, 30)
      const pixels = ctx.getImageData(0, 0, 40, 30).data
      const grey = []
      for (let i = 0; i < pixels.length; i += 4)
        grey.push((pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) / 4)
      grey.sort((a, b) => a - b)
      return grey[grey.length - 13] - grey[12]
    }, image.toString('base64'))
    console.log('Menu scene brightness range', range)
    if (range < 40) errors.push('The sky and pier are missing from the first menu screenshot')
  }
  return image
}
/** Project the real tee and cup with the same settled camera settings. Compare
 * with the measured HUD rectangles including the power bar on narrow phones. */
async function inspect(id: OriginalId | Hole, mode: 'shot' | 'overview' | 'top') {
  const hud = await page.locator('.hud').evaluate(readHud)
  const extras = await page.locator('.pin-hint,.help').evaluateAll((nodes) =>
    nodes.map((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      return { left, right, top, bottom, group: el.className }
    }),
  )
  errors.push(...obstructed(id, mode, hud, extras))
}
try {
  await page.goto(new URL('play/', GAME_URL ?? 'http://127.0.0.1:4187/').href, {
    waitUntil: 'domcontentloaded',
  })
  await button(t.quick).waitFor()
  if (!GUIDE && !COURSE) await capture('menu')
  let selected = 0
  for (const [i, subject] of subjects.entries()) {
    const place = typeof subject === 'string' ? subject : subject.conditions.place
    if (ONLY && !ONLY.split(',').includes(place)) continue
    selected++
    const start = errors.length
    // Only the validated environment and ordinal reach the filesystem. Course
    // names can contain duplicate titles, dots or slashes.
    const id = typeof subject === 'string' ? subject : String(i + 1).padStart(2, '0') + '-' + place
    if (typeof subject !== 'string') {
      const bad = validate(subject).filter((warning) => warning.fatal)
      if (bad.length) throw Error(id + ' is not playable: ' + JSON.stringify(bad))
      // Import one at a time. The most recent import is the top card, even
      // if another revision with the same name appeared earlier in the file.
      await button(t.studio).click()
      await page.locator('input[type=file]').setInputFiles({
        name: id + '.ngputt.json',
        mimeType: 'application/json',
        buffer: Buffer.from(writeCourse(envelope([subject]))),
      })
      const message = await page.locator('.library .notice').innerText()
      if (!message.startsWith(t.imported)) throw Error(id + ' ' + message)
      await button(t.play + ' ' + subject.name)
        .first()
        .click()
    } else if (GUIDE) {
      // Opening the original directly preserves the tour number on the flag and in the HUD.
      await button(t.studio).click()
      await page
        .locator('.library-tabs')
        .getByRole('button', { name: t.originals, exact: true })
        .click()
      await button(t.play + ' ' + original(subject).name).click()
      await page.locator('.course-title > strong').waitFor()
      if (
        (await page.locator('.course-title > strong').textContent()) !== String(i + 1).padStart(2, '0')
      )
        throw Error('Unexpected hole number in ' + id)
    } else {
      await button(t.match).click()
      await page.getByLabel(t.choose).selectOption(String(i))
      await button(t.start).and(page.locator(':enabled')).waitFor()
      await capture(id + '-preview')
      await button(t.start).click()
    }
    await page.locator(controls === 'set' ? '.dial' : '[data-ball-pull]').waitFor()
    await capture(id)
    await inspect(subject, 'shot')
    if (GUIDE && !TOP) {
      await button(t.pause).click()
      await button(t.home).click()
      console.log(id, errors.slice(start))
      continue
    }
    if (DUSK && subject === 'krabi') {
      await page.waitForTimeout(66000)
      await capture('krabi-evening')
      await page.waitForTimeout(68000)
      await capture('krabi-dusk')
    }
    await button(t.camera).click()
    await capture(id + '-overview')
    await inspect(subject, 'overview')
    if (TOP) {
      await button(t.camera).click()
      await capture(id + '-top')
      await inspect(subject, 'top')
    }
    await button(t.pause).click()
    await button(t.home).click()
    console.log(id, errors.slice(start))
  }
  if (!selected && COURSE) throw Error('No holes matched ONLY in this course file')
  if (STUDIO) {
    await button(t.studio).click()
    await page.locator('.library-tabs').getByRole('button', { name: t.originals, exact: true }).click()
    await page
      .locator('.tile')
      .filter({ hasText: 'Last Light' })
      .getByRole('button', { name: t.editCopy })
      .click()
    await page.locator('.edit-surface').waitFor()
    await button(t.environment).click()
    const mode = button('3D')
    await mode.and(page.locator('[aria-pressed="false"]')).waitFor()
    const plan = await capture('studio')
    await mode.click()
    await mode.and(page.locator('[aria-pressed="true"]')).waitFor()
    const inspection = await capture('studio-3d')
    const frames: [string, string] = [plan.toString('base64'), inspection.toString('base64')]
    const difference = await page.evaluate(changedStudioPixels, frames)
    console.log('Studio view change', (difference * 100).toFixed(1) + '%')
    if (difference < 0.1) errors.push('The Studio 3D screenshot still resembles the plan view')
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
