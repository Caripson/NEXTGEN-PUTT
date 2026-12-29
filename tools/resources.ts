import { returningProfile } from './test-profile'
/** Count explicit GL allocations and releases as a player previews each course in sequence. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { webkit } from '@playwright/test'
import { originalIds } from '../src/course/model'
import { en } from '../src/lang/en'

const {
  GAME_URL = 'http://127.0.0.1:4187/',
  DETAIL = 'high',
  OUTPUT = '.artifacts/webgl.json',
} = process.env
assert(
  ['low', 'medium', 'high'].includes(DETAIL),
  'Choose a fixed graphics level to compare repeated previews.',
)
const browser = await webkit.launch()
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 }, locale: 'en-GB' })
  page.setDefaultTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(returningProfile)
  await page.addInitScript((quality) => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality, muted: true }),
    )
    // Count at a repeatable point on the animated route. With a free-running
    // clock a train can enter the frustum on a single pass, compiling a
    // shared program later. Draws, GL fences and disposal still run normally.
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => request(() => cb(1))
    const gl = WebGL2RenderingContext.prototype
    const counts: Record<string, number> = {}
    const live = new WeakMap<object, Record<string, number>>()
    // Tag each handle by the preview in which it was allocated. A moving boat
    // entering the frustum can change counts even on an identical course.
    let active: Record<string, number> = {}
    const previous: Record<string, number>[] = []
    Reflect.set(window, 'nextPreview', () => {
      previous.push(active)
      active = {}
    })
    for (const kind of [
      'Buffer',
      'Texture',
      'Program',
      'Shader',
      'Framebuffer',
      'Renderbuffer',
      'VertexArray',
    ]) {
      counts[kind] = 0
      for (const op of ['create', 'delete']) {
        const name = op + kind
        const fn = Reflect.get(gl, name)
        Reflect.set(gl, name, function (this: WebGL2RenderingContext, ...args: unknown[]) {
          const result = Reflect.apply(fn, this, args)
          if ((this.canvas as HTMLCanvasElement).id === 'world') {
            if (op === 'create' && result) {
              live.set(result as object, active)
              active[kind] = (active[kind] ?? 0) + 1
              counts[kind]++
            }
            if (op === 'delete' && args[0]) {
              const owner = live.get(args[0] as object)
              if (owner) {
                owner[kind]--
                counts[kind]--
                live.delete(args[0] as object)
              }
            }
          }
          return result
        })
      }
    }
    Reflect.set(window, 'webglHandles', () => {
      const carried: Record<string, number> = {}
      for (const kind of Object.keys(counts)) {
        carried[kind] = previous.reduce((a, b) => a + (b[kind] ?? 0), 0)
      }
      return { counts: { ...counts }, carried }
    })
  }, DETAIL)
  await page.goto(new URL('play/', GAME_URL).href, { waitUntil: 'domcontentloaded' })
  // Three shares one indexed sprite quad across ALL scenes. Its two buffers
  // (80 bytes of position + UV and 12 bytes of indices) are created lazily.
  // Show the real ball and cup sprites once so that a lighthouse moving into
  // view cannot warm that global geometry on a random measured pass.
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button(en.quick).click()
  await page.locator('[data-ball-pull]').waitFor()
  await button(en.camera).click()
  await page.evaluate(async () => {
    for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
  })
  await button(en.pause).click()
  await button(en.home).click()
  await button(en.match).click()
  const choose = page.getByLabel(en.choose),
    start = page.getByRole('button', { name: en.start, exact: true })
  type Sample = { counts: Record<string, number>; carried: Record<string, number> }
  const runs: Sample[][] = []
  for (let run = 0; run < 4; run++) {
    const rows: Sample[] = []
    for (const [index, id] of originalIds.entries()) {
      await page.evaluate(() => Reflect.get(window, 'nextPreview')())
      await choose.selectOption(String(index))
      await start.and(page.locator(':enabled')).waitFor()
      const numbers = await page.evaluate(async () => {
        for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
        return Reflect.get(window, 'webglHandles')() as Sample
      })
      rows.push(numbers)
      console.log(
        run + 1,
        id,
        ...Object.values(numbers.counts),
        'carried',
        ...Object.values(numbers.carried),
      )
    }
    runs.push(rows)
  }
  mkdirSync(dirname(OUTPUT), { recursive: true })
  writeFileSync(
    OUTPUT,
    JSON.stringify(
      {
        engine: 'WebKit ' + browser.version(),
        quality: DETAIL,
        animation: 'fixed frame',
        viewport: [960, 600],
        places: originalIds,
        runs,
      },
      null,
      2,
    ) + '\n',
  )
  assert.deepEqual(errors, [])
  assert(runs[0].every(({ counts }) => counts.Buffer > 0 && counts.Texture > 0 && counts.Program > 0))
  // Allow engine caches to warm on the first pass. Compare like-for-like plays thereafter.
  for (const run of runs.slice(2))
    for (const [i, row] of run.entries()) {
      for (const [kind, count] of Object.entries(row.carried))
        assert(count <= runs[1][i].carried[kind], originalIds[i] + ' retained ' + kind + ' handles')
    }
} finally {
  await browser.close()
}
