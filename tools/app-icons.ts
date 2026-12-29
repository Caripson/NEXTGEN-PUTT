/** Rasterise our vector mark for mobile launchers. No remote fonts or URLs. */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const source = readFileSync('art/icons/putt.svg').toString('base64')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage()
  mkdirSync('public/icons', { recursive: true })
  for (const n of [180, 192, 512]) {
    const data = await page.evaluate(
      async ({ source, n }) => {
        const image = new Image()
        image.src = 'data:image/svg+xml;base64,' + source
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = n
        const ctx = canvas.getContext('2d', { alpha: false })!
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(image, 0, 0, n, n)
        return canvas.toDataURL('image/png').split(',')[1]
      },
      { source, n },
    )
    writeFileSync('public/icons/putt-' + n + '.png', Buffer.from(data, 'base64'))
  }
} finally {
  await browser.close()
}
