/** Sample the white practice ball on a CSS-sized screenshot.
 * The DOM power label can reach 100% a few frames before the GPU draws
 * the ball at the end of the drag. Do not count the coral line or timber.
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
