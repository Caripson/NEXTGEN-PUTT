/** Capture live cameras in the built game. No test hooks in the game runtime. */
import { mkdirSync } from 'node:fs'
import { webkit, chromium } from '@playwright/test'
import { places, type Place } from '../src/course/model'
import { compile } from '../src/course/geometry'
import { startBall } from '../src/simulation/physics'
import { Rig, midPoint } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { original } from '../tests/helpers'

const {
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
} = process.env
const out = OUTPUT ?? '.artifacts/gallery'
const width = Number(WIDTH ?? 1120),
  height = Number(HEIGHT ?? 680)
const language = LANGUAGE === 'sv' ? 'sv' : 'en'
const t = language === 'sv' ? sv : en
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
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
await page.addInitScript(
  (settings) => localStorage.setItem('ngputt.preferences.v1', JSON.stringify(settings)),
  { quality: DETAIL ?? 'medium', language, tips: false, autoReplay: false, muted: true },
)
const button = (name: string) => page.getByRole('button', { name, exact: true })
async function capture(name: string) {
  await page.waitForTimeout(800)
  await page.screenshot({ path: out + '/' + name + '.jpg', quality: GUIDE ? 86 : 92 })
}
/** Project the real tee and cup with the same settled camera settings. Compare
 * with the measured HUD rectangles including the power bar on narrow phones. */
async function inspect(id: Place, mode: 'shot' | 'overview' | 'top') {
  const c = compile(original(id)),
    rig = new Rig(),
    ball = startBall(c)
  const focus = mode === 'shot' ? ball : midPoint(c)
  const yaw = mode === 'shot' ? c.tee.yaw : mode === 'overview' ? 19 : 0
  rig.update(
    c,
    { focus, mode, yaw, pitch: 0, zoom: 1, locked: false, reduced: false, seconds: 0 },
    1 / 60,
    width,
    height,
  )
  const bounds = await page
    .locator('.hud button,.course-title,.stats,.pull,.wind,.angle,.pin-hint')
    .evaluateAll((nodes) =>
      nodes.map((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect()
        return { left, right, top, bottom, name: el.getAttribute('aria-label') || el.className }
      }),
    )
  for (const [name, q] of [
    ['cup', c.cup],
    ['ball', ball],
  ] as const) {
    const p = v3(q).project(rig.camera)
    const x = ((p.x + 1) * width) / 2,
      y = ((1 - p.y) * height) / 2
    const context = `${id} ${mode} ${name} (${Math.round(x)}, ${Math.round(y)})`
    if (Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1 || p.z < 0 || p.z >= 1) {
      if (mode !== 'shot' || name !== 'cup' || !bounds.some((b) => b.name.includes('pin-hint')))
        errors.push(context + ' out of frame')
      continue
    }
    for (const b of bounds) {
      if (x >= b.left - 3 && x <= b.right + 3 && y >= b.top - 3 && y <= b.bottom + 3)
        errors.push(context + ' covered by ' + b.name)
    }
  }
}
try {
  await page.goto(GAME_URL ?? 'http://127.0.0.1:4187/', { waitUntil: 'domcontentloaded' })
  await button(t.quick).waitFor()
  if (!GUIDE) await capture('menu')
  for (const [i, id] of places.entries()) {
    if (ONLY && !ONLY.split(',').includes(id)) continue
    if (GUIDE) {
      // Opening the original directly preserves the tour number on the flag and in the HUD.
      await button(t.studio).click()
      await button(t.originals).click()
      await button(t.play + ' ' + original(id).name).click()
      await page.locator('.course-title strong').waitFor()
      if ((await page.locator('.course-title strong').textContent()) !== String(i + 1).padStart(2, '0'))
        throw Error('Unexpected hole number in ' + id)
    } else {
      await button(t.match).click()
      await page.getByLabel(t.choose).selectOption(String(i))
      await capture(id + '-preview')
      await button(t.start).click()
    }
    await page.locator('[data-pull]').waitFor()
    await capture(id)
    await inspect(id, 'shot')
    if (GUIDE) {
      await button(t.pause).click()
      await button(t.home).click()
      console.log(
        id,
        errors.filter((e) => e.startsWith(id)),
      )
      continue
    }
    if (DUSK && id === 'krabi') {
      await page.waitForTimeout(66000)
      await capture('krabi-evening')
      await page.waitForTimeout(68000)
      await capture('krabi-dusk')
    }
    await button(t.camera).click()
    await capture(id + '-overview')
    await inspect(id, 'overview')
    if (TOP) {
      await button(t.camera).click()
      await capture(id + '-top')
      await inspect(id, 'top')
    }
    await button(t.pause).click()
    await button(t.home).click()
    console.log(
      id,
      errors.filter((e) => e.startsWith(id)),
    )
  }
  if (STUDIO) {
    await button(t.studio).click()
    await button(t.originals).click()
    await page
      .locator('.tile')
      .filter({ hasText: 'Last Light' })
      .getByRole('button', { name: t.editCopy })
      .click()
    await page.locator('.edit-surface').waitFor()
    await button(t.environment).click()
    await capture('studio')
    await button('3D').click()
    await capture('studio-3d')
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
