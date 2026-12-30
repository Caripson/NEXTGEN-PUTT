/** Browser-side navigation timings. Each page has an empty profile.
 * Process, driver and operating-system caches may survive between loads. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { cpus, platform, release } from 'node:os'
import { webkit } from '@playwright/test'

const {
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/loading.json',
  EXAMPLE = 'faraos-vik',
  REPEAT = '3',
} = process.env
assert.ok(GAME_URL.endsWith('/') && /^[a-z0-9-]+$/.test(EXAMPLE))
const count = Number(REPEAT)
assert.ok(Number.isInteger(count) && count >= 1 && count <= 12)
const viewport = { width: 1180, height: 820 }
const browser = await webkit.launch()
const runs = []
try {
  for (let run = 1; run <= count; run++) {
    for (const [name, path, selector] of [
      ['welcome', '', '.launch .action'],
      ['menu', 'play/', 'button.quick:enabled'],
      ['setup', 'play/?match=' + EXAMPLE, '.setup-go button:enabled'],
      ['edit', 'play/?studio=' + EXAMPLE, '.edit-surface'],
    ]) {
      const page = await browser.newPage({ viewport, locale: 'sv-SE', hasTouch: true })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
      })
      page.setDefaultTimeout(75000)
      // Stay inside the page's monotonic clock. The callback pair includes
      // an opportunity for the actual scene to render after React commits.
      await page.addInitScript(async (target) => {
        let start = 0
        for (;;) {
          await new Promise(requestAnimationFrame)
          // The Studio surface is SVG and therefore has no offsetWidth.
          const box = document.querySelector(target)?.getBoundingClientRect()
          if (!box?.width || !box.height || document.querySelector('dialog.first-flight[open]'))
            continue
          if (!start) {
            start = performance.now()
            continue
          }
          const secondFrame = performance.now()
          const hero = document.querySelector<HTMLImageElement>('.poster img')
          if (hero) {
            await hero.decode()
            await new Promise(requestAnimationFrame)
          }
          Reflect.set(window, 'puttViewTime', {
            visible: start,
            secondFrame,
            withImage: performance.now(),
          })
          break
        }
      }, selector)
      await page.goto(new URL(path, GAME_URL).href, { waitUntil: 'domcontentloaded' })
      await page
        .waitForFunction(() => Reflect.has(window, 'puttViewTime'))
        .catch((err) => {
          throw new Error([name, ...errors, String(err)].join(' / '))
        })
      const sample = await page.evaluate(() => {
        const timing = Reflect.get(window, 'puttViewTime') as {
          visible: number
          secondFrame: number
          withImage: number
        }
        const resources = performance.getEntriesByType('resource')
        return {
          ...timing,
          requests: resources.length,
          lastResource: Math.max(0, ...resources.map((entry) => entry.startTime + entry.duration)),
        }
      })
      if (name === 'setup') {
        const selected = Number(await page.locator('.select-course select').inputValue())
        assert.ok(selected >= 9, 'Example missing')
      }
      if (name === 'edit') assert.ok(await page.locator('.studio-name input').inputValue())
      if (name === 'menu') {
        await page.locator('button.quick').tap()
        await page.locator('[data-ball-pull]').waitFor()
      }
      assert.deepEqual(errors, [])
      console.log(run, name, Math.round(sample.withImage), 'ms')
      runs.push({ run, name, ...sample })
      await page.close()
    }
  }
  mkdirSync(dirname(OUTPUT), { recursive: true })
  const info = {
    browser: 'WebKit ' + browser.version(),
    os: platform() + ' ' + release(),
    cpu: cpus()[0].model,
    viewport,
    example: EXAMPLE,
  }
  writeFileSync(OUTPUT, JSON.stringify({ info, runs }, null, 2) + '\n')
} finally {
  await browser.close()
}
