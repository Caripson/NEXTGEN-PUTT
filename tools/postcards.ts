import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { webkit, chromium } from '@playwright/test'
import { createServer } from 'vite'
import { showcase } from './showcase'
import { places, tourPlaces, expeditionIds, isExpedition } from '../src/course/model'
import { starterShapes } from '../src/editor/templates'
import { scenes } from '../src/editor/scenes'
import type { shoot, Format } from './postcard-lab'

const out = process.env.OUTPUT ?? 'src/welcome/pictures'
const extras = new Map(showcase().map(({ info, hole }) => ['bonus-' + info.slug, hole]))
const cards = process.env.CARDS ?? 'src/ui/gallery'
const landscapes = process.env.LOCATIONS ?? 'src/ui/landscapes'
mkdirSync(landscapes, { recursive: true })
mkdirSync(cards, { recursive: true })
mkdirSync(out, { recursive: true })
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-postcards',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'exposure',
      configureServer(s) {
        s.middlewares.use('/camera', (_, res) => {
          res.setHeader('content-type', 'text/html')
          res.end('<!doctype html><body style="margin:0;"></body>')
        })
      },
    },
  ],
})
await server.listen()
const browser =
  process.env.ENGINE !== 'webkit'
    ? await chromium.launch({
        executablePath: process.env.CHROMIUM_BIN,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      })
    : await webkit.launch()
try {
  const page = await browser.newPage()
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.goto(server.resolvedUrls!.local[0] + 'camera')
  const camera = await page.evaluateHandle(
    async (url) => (await import(url)).shoot() as ReturnType<typeof shoot>,
    '/tools/postcard-lab.ts',
  )
  for (const id of [...places, ...expeditionIds, ...scenes, ...starterShapes, ...extras.keys()]) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue
    const hero = id === 'krabi',
      tour = tourPlaces.some((name) => name === id)
    const extra = extras.get(id)
    const cover: Format[] = extra
      ? ['bonus']
      : tour
        ? ['wide', 'small', 'card']
        : isExpedition(id) || scenes.some((name) => name === id)
          ? ['wide', 'card']
          : starterShapes.some((name) => name === id)
            ? ['card']
            : []
    if (places.some((name) => name === id)) cover.push('location')
    if (isExpedition(id)) cover.push('aerial')
    for (const format of cover) {
      if (process.env.VARIANT && format !== process.env.VARIANT) continue
      const narrow = format === 'small',
        card = format === 'card' || format === 'location' || format === 'bonus'
      const width = card
        ? 992
        : narrow
          ? 926
          : hero
            ? 2112
            : tour
              ? 1672
              : isExpedition(id)
                ? 1536
                : 1320
      const height = card
        ? 558
        : narrow
          ? 928
          : tour || isExpedition(id)
            ? Math.round(width * 0.594)
            : 884
      await page.setViewportSize({ width, height })
      const encoded = await camera.evaluate(
        (capture, settings) => capture(settings.id, settings.format, settings.extra),
        { id, format, extra },
      )
      if (problems.length) throw Error(problems.join('\n'))
      const image = execFileSync(
        'cwebp',
        [
          '-quiet',
          ...(card ? ['-resize', '496', '0'] : []),
          '-q',
          card ? '82' : hero ? '90' : '85',
          '-m',
          '6',
          '-o',
          '-',
          '--',
          '-',
        ],
        { input: Buffer.from(encoded.split(',')[1], 'base64'), maxBuffer: 8000000 },
      )
      const file =
        (format === 'location' ? landscapes : card && !extra ? cards : out) +
        '/' +
        id +
        (narrow ? '-small' : format === 'aerial' ? '-plan' : '') +
        '.webp'
      writeFileSync(file, image)
      console.log(file, image.length)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
