import { Euler, Matrix4, Quaternion } from 'three'
import { clamp } from '../course/model'
import { dimpleField, patternMap, type Style } from './ball'

/** Orthographic ray/sphere intersections use the same material maps as the
 * playing ball. The picker can spin freely with just one WebGL context per tab. */
export function spherePreview(canvas: HTMLCanvasElement, reduced: boolean, thumbnail = false) {
  // Give stationary previews more detail on high-density screens. Keep the
  // lighter buffer for auto-spin and a single frame for the name field.
  const size = thumbnail ? 160 : reduced && window.devicePixelRatio > 1 ? 352 : 268
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const surface = document.createElement('canvas')
  surface.width = surface.height = size
  const staging = surface.getContext('2d')
  if (!ctx || !staging) return
  const image = ctx.createImageData(size, size)
  const { pixels, w, h } = dimpleField()
  // Positions on a unit sphere, fixed in camera space. Only the orientation changes.
  const rays = new Float32Array(size * size * 3)
  const r = size * 0.46
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const nx = (x + 0.5 - size / 2) / r,
        ny = (size / 2 - y - 0.5) / r
      const radius = Math.hypot(nx, ny)
      image.data[4 * i + 3] = 255 * clamp((1 - radius) * r + 0.5, 0, 1)
      if (!image.data[4 * i + 3]) continue
      rays[3 * i] = nx
      rays[3 * i + 1] = ny
      rays[3 * i + 2] = Math.sqrt(Math.max(0, 1 - radius * radius))
    }
  const rotation = new Quaternion()
  const transform = new Matrix4()
  let paint: ImageData | undefined
  function draw() {
    if (!paint) return
    const m = transform.makeRotationFromQuaternion(rotation).elements
    const data = image.data,
      ink = paint.data
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
      if (!data[i + 3]) continue
      const x = rays[j],
        y = rays[j + 1],
        z = rays[j + 2]
      // Inverse rotation maps each point to the spin axis of the sphere.
      const a = m[0] * x + m[1] * y + m[2] * z,
        b = m[4] * x + m[5] * y + m[6] * z,
        c = m[8] * x + m[9] * y + m[10] * z
      const u = (1 + Math.atan2(c, -a) / (2 * Math.PI)) % 1
      const v = Math.acos(clamp(b, -1, 1)) / Math.PI
      // Interpolate across texel centres so the thin printed edges stay
      // smooth as the ball turns. Longitude wraps, latitude stops at the poles.
      const px = u * paint.width - 0.5
      const py = clamp(v * paint.height - 0.5, 0, paint.height - 1)
      const x0 = Math.floor(px),
        y0 = Math.floor(py)
      const a0 = 4 * (y0 * paint.width + (x0 < 0 ? paint.width - 1 : x0))
      const a1 = 4 * (y0 * paint.width + (x0 + 1 === paint.width ? 0 : x0 + 1))
      const row = y0 < paint.height - 1 ? 4 * paint.width : 0
      const dx = px - x0,
        dy = py - y0
      const k = 4 * (Math.min(h - 1, Math.floor((1 - v) * h)) * w + Math.floor(u * w))
      // Lift the normal-map sample into the tangent frame, then return to view space.
      const d = Math.sqrt(a * a + c * c) || 1
      const tx = (pixels[k] - 128) / 127,
        ty = (pixels[k + 1] - 128) / 127,
        tz = (pixels[k + 2] - 128) / 127
      const p = a * tz + (c * tx - a * b * ty) / d,
        q = b * tz + d * ty,
        s = c * tz - (a * tx + c * b * ty) / d
      const nx = m[0] * p + m[4] * q + m[8] * s,
        ny = m[1] * p + m[5] * q + m[9] * s,
        nz = m[2] * p + m[6] * q + m[10] * s
      const diffuse = 0.51 + 0.105 * ny + 0.437 * Math.max(0, -0.46 * nx + 0.61 * ny + 0.64 * nz)
      const shine = 85 * Math.pow(clamp(-0.26 * nx + 0.34 * ny + 0.904 * nz, 0, 1), 50)
      const edge = (1 - z) ** 2 * (1.15 + 0.45 * x)
      for (let channel = 0; channel < 3; channel++) {
        const left = a0 + channel,
          right = a1 + channel
        const top = ink[left] * (1 - dx) + ink[right] * dx
        const bottom = ink[left + row] * (1 - dx) + ink[right + row] * dx
        const color = top + dy * (bottom - top)
        const rim = channel === 0 ? 13 : channel === 1 ? 35 : 51
        data[i + channel] = color * diffuse + shine + rim * edge
      }
    }
    // A single, stationary putImageData can leave a stale composited frame in
    // reduced-motion mode. Explicitly blit the complete image into the visible layer.
    staging!.putImageData(image, 0, 0)
    ctx!.clearRect(0, 0, size, size)
    ctx!.drawImage(surface, 0, 0)
  }
  let drag: number | undefined,
    lastX = 0,
    lastY = 0,
    last = 0,
    raf = 0,
    dirty = false
  const turn = new Quaternion(),
    angles = new Euler()
  function rotate(yaw: number, pitch: number) {
    rotation.premultiply(turn.setFromEuler(angles.set(pitch, yaw, 0))).normalize()
    dirty = true
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function frame(now: number) {
    if (now - last >= 32) {
      if (drag === undefined && !reduced) rotate(Math.min(now - last, 100) * 0.00055, 0)
      if (dirty) draw()
      last = now
      dirty = false
    }
    raf = dirty || !reduced ? requestAnimationFrame(frame) : 0
  }
  function change(style: Style) {
    // Show the printed face on opening the picker. Keep manual rotation
    // across colour changes so the player can compare any side of the ball.
    if (!paint)
      rotation.setFromEuler(
        style.avatar === undefined ? new Euler(0.19, 0.62, -0.29) : new Euler(0.035, -0.04, 0.12),
      )
    const texture = patternMap(style, thumbnail ? 1 : undefined)
    const map = texture.image as HTMLCanvasElement
    paint = map.getContext('2d')!.getImageData(0, 0, map.width, map.height)
    texture.dispose()
    dirty = true
    if (thumbnail) draw()
    else if (!raf) raf = requestAnimationFrame(frame)
  }
  if (thumbnail) return { change, dispose() {} }
  canvas.onpointerdown = (e) => {
    if (drag !== undefined) return
    canvas.setPointerCapture(e.pointerId)
    drag = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (drag !== e.pointerId) return
    rotate((e.clientX - lastX) * 0.022, (e.clientY - lastY) * 0.022)
    lastX = e.clientX
    lastY = e.clientY
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (drag === e.pointerId) drag = undefined
      }
  canvas.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    rotate(
      e.key === 'ArrowRight' ? 0.32 : e.key === 'ArrowLeft' ? -0.32 : 0,
      e.key === 'ArrowDown' ? 0.32 : e.key === 'ArrowUp' ? -0.32 : 0,
    )
  }
  return {
    change,
    dispose() {
      cancelAnimationFrame(raf)
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onkeydown =
          null
    },
  }
}
