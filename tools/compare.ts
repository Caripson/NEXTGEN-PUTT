import { returningProfile } from './test-profile'
/** Compare two static builds on one WebKit renderer. Freeze animation timestamps
 * only for pixel checks. Performance and interaction suites use live time. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { webkit } from '@playwright/test'
import { originalIds, tourPlaces } from '../src/course/model'
import { en } from '../src/lang/en'

const {
  BASELINE_URL,
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/comparison',
} = process.env
assert(BASELINE_URL, 'Set BASELINE_URL to an earlier static build.')
const places = process.env.TOUR === 'all' ? originalIds : tourPlaces
const browser = await webkit.launch()
const width = 1140,
  height = 670
const baseline = new Map<string, Buffer>()
const errors: string[] = []
let checked = 0

try {
  for (const [key, url] of [
    ['baseline', BASELINE_URL],
    ['candidate', GAME_URL],
  ]) {
    const dir = OUTPUT + '/' + key
    mkdirSync(dir, { recursive: true })
    const page = await browser.newPage({ viewport: { width, height }, locale: 'en-GB' })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(returningProfile)
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => request(() => cb(1))
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({
          language: 'en',
          quality: 'high',
          reduced: true,
          tips: false,
          muted: true,
        }),
      )
    })
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    async function capture(name: string) {
      // Allow the reflection pass and fonts to settle at identical scene time.
      await page.evaluate(async () => {
        await document.fonts.ready
        for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
      })
      const shot = await page.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' })
      if (key === 'baseline') {
        baseline.set(name, shot)
        return
      }
      const expected = baseline.get(name)!
      // PNG byte equality is a fast path. For a different encoding compare
      // the actual composited pixels before reporting a difference.
      const differences = expected.equals(shot)
        ? 0
        : await page.evaluate(
            async (images) => {
              const [a, b] = await Promise.all(
                images.map(async (src) => {
                  const image = new Image()
                  image.src = 'data:image/png;base64,' + src
                  await image.decode()
                  const target = document.createElement('canvas')
                  target.width = image.width
                  target.height = image.height
                  const ctx = target.getContext('2d')!
                  ctx.drawImage(image, 0, 0)
                  return ctx.getImageData(0, 0, target.width, target.height).data
                }),
              )
              let count = 0
              for (let i = 0; i < a.length; i += 4)
                if (
                  a[i] !== b[i] ||
                  a[i + 1] !== b[i + 1] ||
                  a[i + 2] !== b[i + 2] ||
                  a[i + 3] !== b[i + 3]
                )
                  count++
              return count
            },
            [expected, shot].map((x) => x.toString('base64')),
          )
      if (differences) errors.push(name + ' changed in ' + differences + ' pixels')
      checked += width * height
      console.log(name, differences, 'changed')
    }
    await page.goto(
      new URL(key === 'baseline' && process.env.LEGACY_BASELINE ? './' : 'play/', url).href,
      { waitUntil: 'domcontentloaded' },
    )
    await button(en.quick).waitFor()
    await capture('menu')
    await button(en.match).click()
    const select = page.getByLabel(en.choose)
    for (const [i, name] of places.entries()) {
      await select.selectOption(String(i))
      await page.locator('.setup-go button:enabled').waitFor()
      await capture(name)
    }
    await page.close()
  }
  assert.equal(checked, (places.length + 1) * width * height)
  assert.deepEqual(errors, [])
  console.log(checked, 'pixels matched')
} finally {
  await browser.close()
}
