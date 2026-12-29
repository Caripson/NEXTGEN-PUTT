/** Sample the white practice ball on a CSS-sized screenshot.
 * The DOM power label can reach 100% a few frames before the GPU draws
 * the ball at the end of the drag. Exclude timber around the dragged ball.
 * These functions run in the target browser without application hooks. */
export async function paintedFrames() {
  for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
}

export async function whiteAtGrip({ image, x, y }: { image: string; x: number; y: number }) {
  const shot = new Image()
  shot.src = 'data:image/jpeg;base64,' + image
  await shot.decode()
  const sample = document.createElement('canvas')
  const side = 12
  sample.width = sample.height = side
  const context = sample.getContext('2d')!
  context.drawImage(shot, side / 2 - Math.round(x), side / 2 - Math.round(y))
  const pixels = context.getImageData(0, 0, side, side).data
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    const lo = Math.min(r, g, b)
    if (lo > 155 && Math.max(r, g, b) - lo < 22) count++
  }
  return count / (side * side)
}

/** A full overhead pull should show all three colours, even when the
 * physical guide fits inside the marker on a very long hole. */
export async function levelRing({
  image,
  x,
  y,
  diameter,
}: {
  image: string
  x: number
  y: number
  diameter: number
}) {
  const shot = new Image()
  shot.src = 'data:image/jpeg;base64,' + image
  await shot.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')!
  context.drawImage(shot, x - diameter / 2, y - diameter / 2, diameter, diameter, 0, 0, 64, 64)
  const data = context.getImageData(0, 0, 64, 64).data
  let mint = 0,
    gold = 0,
    coral = 0
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      if (Math.abs(Math.hypot(i - 31.5, j - 31.5) - 28) > 2) continue
      const base = 4 * (i + 64 * j)
      const r = data[base],
        g = data[base + 1],
        b = data[base + 2]
      if (g > 158 && g - r > 48 && b > 111) mint++
      if (r > 179 && g > 130 && g - b > 50) gold++
      if (r > 170 && r - g > 64 && r - b > 68) coral++
    }
  return { mint, gold, coral }
}
