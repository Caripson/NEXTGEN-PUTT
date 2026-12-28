/** Evaluate in the browser. Compare the central course area in the actual
 * screenshots, clear of the two inspectors and the button that was pressed.
 * Ignore JPEG noise and small changes such as moving the selection cursor. */
export async function changedStudioPixels(frames: [string, string]) {
  const width = 64
  const height = 48
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const samples = []
  for (const jpeg of frames) {
    const img = new Image()
    img.src = 'data:image/jpeg;base64,' + jpeg
    await img.decode()
    const w = img.naturalWidth
    const h = img.naturalHeight
    ctx.drawImage(img, 0.32 * w, 0.22 * h, 0.32 * w, 0.54 * h, 0, 0, width, height)
    samples.push(ctx.getImageData(0, 0, width, height).data)
  }
  const [plan, inspection] = samples
  let changed = 0
  for (let i = 0; i < plan.length; i += 4) {
    const delta = Math.max(
      Math.abs(plan[i] - inspection[i]),
      Math.abs(plan[i + 1] - inspection[i + 1]),
      Math.abs(plan[i + 2] - inspection[i + 2]),
    )
    if (delta >= 24) changed++
  }
  return changed / (width * height)
}
