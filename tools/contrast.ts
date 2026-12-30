import { menuLines } from '../tests/menu'
import { returningProfile } from './test-profile'
/** Sample the backgrounds behind visible text on each real course cover.
 * This is a conservative visual check, not an accessibility conformance test.
 * It measures the text's rectangular footprint, including space between glyphs.
 */
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { webkit, type Page } from '@playwright/test'
import { expeditionIds, tourPlaces } from '../src/course/model'

const { GAME_URL = 'http://127.0.0.1:4187/', OUTPUT = '.artifacts/contrast.json' } = process.env
const screens = [
  [1280, 720],
  [844, 390],
  [390, 844],
  [768, 1024],
  [568, 320],
  [320, 568],
  [667, 375],
  [1024, 768],
  [1440, 840],
  [375, 667],
  [390, 685],
  [844, 328],
  [1024, 601],
  [1920, 670],
  [320, 520],
]
const welcome = [
  '.mast nav a',
  '.tour-brand span',
  '.lang',
  '.launch a',
  '.intro p',
  '.tour-photo h2',
  '.tour-country',
  '.tour-photo p',
  '.tour-title',
  '.tour-remix span',
]
const expedition = ['.voyage-pin h3', '.voyage-pin small', '.voyage-tabs span', '.voyage-tabs b']
const menu = ['.quick', '.menu-row', '.spot b', '.spot .location', '.language', '.credit']

async function sample(page: Page, selectors: string[]) {
  const rows = await page.evaluate(async (list) => {
    await document.fonts.ready
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())))
    const results = []
    for (const q of list) {
      for (const el of document.querySelectorAll(q)) {
        if (!el.getClientRects().length) continue
        const s = getComputedStyle(el)
        if (s.clipPath === 'inset(50%)') continue
        const color = s.color.match(/[.\d]+/g)?.map(Number)
        if (!color || !s.color.startsWith('rgb')) throw new Error(s.color)
        for (const node of el.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const rects = [...range.getClientRects()].map((b) => [b.x, b.y, b.right, b.bottom])
          results.push({
            q,
            label: node.textContent.trim().slice(0, 20),
            rects,
            color,
            size: parseFloat(s.fontSize),
            weight: parseInt(s.fontWeight),
          })
        }
      }
    }
    return results
  }, selectors)
  const raw = (await page.screenshot({ animations: 'disabled' })).toString('base64')
  return page.evaluate(
    async ({ rows, raw }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + raw
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      const { width: w, height: h } = canvas
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, w, h).data
      const out = []
      for (const { q, label, rects, color, size, weight } of rows) {
        const samples: number[] = []
        const alpha = color[3] ?? 1
        const floor = size >= 24 || (size >= 18.67 && weight >= 700) ? 3 : 4.5
        for (const [x, y, right, bottom] of rects) {
          for (let b = Math.max(0, Math.ceil(y + 1)); b < Math.min(h, bottom - 1); b += 2) {
            for (let a = Math.max(0, Math.ceil(x + 1)); a < Math.min(w, right - 1); a += 2) {
              const i = 4 * (b * w + a)
              const pixel = [data[i], data[i + 1], data[i + 2]]
              const text = pixel.map((v, j) => color[j] * alpha + v * (1 - alpha))
              const [background, fore] = [pixel, text].map((channels) => {
                const [r, g, blue] = channels.map((v) =>
                  v <= 10.31475 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
                )
                return 0.2126 * r + 0.7152 * g + 0.0722 * blue + 0.05
              })
              samples.push(Math.max(background / fore, fore / background))
            }
          }
        }
        if (!samples.length) continue
        samples.sort((a, b) => a - b)
        const [min, p01, median] = [0, 0.01, 0.5].map((p) =>
          Number(samples[Math.floor(samples.length * p)].toFixed(2)),
        )
        out.push({
          q,
          label,
          floor,
          min,
          p01,
          median,
          samples: samples.length,
          fail: samples.filter((v) => v < floor).length,
        })
      }
      return out
    },
    { rows, raw },
  )
}

const browser = await webkit.launch()
const log: {
  language: string
  width: number
  height: number
  kind: string
  result: Awaited<ReturnType<typeof sample>>
}[] = []
mkdirSync(dirname(OUTPUT), { recursive: true })
try {
  for (const language of ['sv', 'en']) {
    for (const [width, height] of screens) {
      const page = await browser.newPage({
        viewport: { width, height },
        locale: language === 'sv' ? 'sv-SE' : 'en-GB',
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      })
      page.setDefaultTimeout(75000)
      await page.addInitScript(returningProfile)
      await page.addInitScript((language) => {
        const request = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (cb) => request(() => cb(1))
        localStorage.setItem(
          'ngputt.preferences.v1',
          JSON.stringify({ quality: 'low', language, muted: true, reduced: true }),
        )
      }, language)
      const hideText = () =>
        page.addStyleTag({
          content:
            '.hero *,.voyage *,.home *{-webkit-text-fill-color:transparent!important;text-shadow:none!important;} .wordmark{opacity:0!important} *{transition:none!important}',
        })
      const check = async (kind: string, selectors: string[]) => {
        const result = await sample(page, selectors)
        const title =
          selectors === menu ? '.quick' : selectors === expedition ? '.voyage-pin h3' : '.launch a'
        assert(
          result.some((r) => r.q === title),
          kind + ' ' + title,
        )
        log.push({ language, width, height, kind, result })
      }
      await page.goto(GAME_URL)
      await page.locator('.hero').waitFor()
      await hideText()
      const visited = new Set<string>()
      for (let i = 0; i < tourPlaces.length; i++) {
        await page.locator('.poster img').evaluate(async (e) => {
          await (e as HTMLImageElement).decode()
        })
        const href = await page.locator('.tour-photo').getAttribute('href')
        const id = href?.split('=')[1]
        assert(id)
        visited.add(id)
        await check(id, welcome)
        await page.locator('.gallery-controls button').last().click()
      }
      assert.deepEqual(visited, new Set(tourPlaces))
      for (const [index, id] of expeditionIds.entries()) {
        const tab = page.locator('.voyage-tabs button').nth(index)
        await tab.click()
        await page
          .locator('.voyage-pin h3')
          .evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
        await page
          .locator('.voyage-window img')
          .evaluate(async (el) => (el as HTMLImageElement).decode())
        assert.equal(await tab.getAttribute('aria-pressed'), 'true')
        await check(id, expedition)
      }
      await page.goto(new URL('play/', GAME_URL).href)
      await page.locator('button.quick:enabled').waitFor()
      await hideText()
      assert.deepEqual(await page.evaluate(menuLines), [], language + ' ' + width + '×' + height)
      await check('menu', menu)
      // A returning player can have a bright custom course behind these
      // controls. Keep the actual gradients and replace only the 3D layer.
      await page.addStyleTag({ content: 'main.home{background-color:white!important}' })
      await check('menu-white', menu)
      await page.close()
      console.log(language, width, height, 'measured', log.length)
    }
  }
} finally {
  await browser.close()
}
const results = log.flatMap((view) => view.result)
writeFileSync(OUTPUT, JSON.stringify(log, null, 2) + '\n')
console.log(
  log.length,
  'views,',
  results.length,
  'runs of text,',
  results.filter((r) => r.fail).length,
  'with samples to review in',
  OUTPUT,
)
