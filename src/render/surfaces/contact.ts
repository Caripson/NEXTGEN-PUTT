import * as T from 'three'
import { lightPlan } from './practicals'
import type { Course } from '../../course/geometry'
import { isPassage, passage, vertices } from '../../course/obstacles'
import { clamp, type Point } from '../../course/model'
import type { Detail } from '../types'

/** Bake a small plan of the actual course. Red stores occlusion at seams,
 * green the falloff of local lantern light, blue the shadow under the pier.
 * This costs a single texture lookup on mobile, independent of rail count. */
export function contact(c: Course, detail: Detail) {
  const { minX, minZ, maxX, maxZ } = c.bounds
  const w = maxX - minX + 6,
    h = maxZ - minZ + 6
  const canvas = document.createElement('canvas')
  const k = Math.min(62, (detail === 'high' ? 1280 : detail === 'medium' ? 864 : 480) / Math.max(w, h))
  canvas.width = Math.ceil(w * k)
  canvas.height = Math.ceil(h * k)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(k, k)
  ctx.translate(3 - minX, 3 - minZ)
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  for (const f of c.faces) {
    const d = f.roof ? 0 : clamp(f.a.y + 1, 0, 3) * 0.27
    ctx.moveTo(f.a.x - d * 0.55, f.a.z + d)
    ctx.lineTo(f.b.x - d * 0.55, f.b.z + d)
    ctx.lineTo(f.c.x - d * 0.55, f.c.z + d)
    ctx.closePath()
  }
  ctx.fillStyle = '#0000ac'
  ctx.fill()
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.lineWidth = 0.25
  ctx.strokeStyle = '#000031'
  ctx.stroke()
  ctx.beginPath()
  for (const w of c.walls) {
    if (w.radius > 0.29 || w.a.y > w.owner.y + 0.25) continue
    ctx.moveTo(w.a.x, w.a.z)
    ctx.lineTo(w.b.x, w.b.z)
  }
  for (const [radius, shade] of [
    [0.45, 8],
    [0.31, 9],
    [0.225, 13],
    [0.16, 22],
    [0.119, 43],
    [0.09, 53],
    [0.073, 57],
  ]) {
    ctx.strokeStyle = 'rgb(' + shade + ',0,0)'
    ctx.lineWidth = 2 * radius
    ctx.stroke()
  }
  // Large obstacles occlude the skylight under their roof. Reuse the
  // collision footprints so resizing a portal moves the shading with it.
  function imprint(points: readonly Point[], shade: number, falloff: number) {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x, p.z)
    if (points.length >= 3) ctx.closePath()
    ctx.fillStyle = 'rgb(' + shade + ',0,0)'
    if (points.length >= 3) ctx.fill()
    for (let i = 4; i > 0; i--) {
      ctx.lineWidth = i * falloff * 0.5
      ctx.strokeStyle = 'rgb(' + Math.ceil(shade / (5.8 * i)) + ',0,0)'
      ctx.stroke()
    }
  }
  for (const p of c.hole.parts) {
    if (isPassage(p.kind)) {
      const { at, half, side, radius, jambs } = passage(p)
      imprint(
        [at(-side, 0, -half), at(side, 0, -half), at(side, 0, half), at(-side, 0, half)],
        p.kind === 'cave' ? 133 : 89,
        0.5,
      )
      for (const row of jambs) {
        ctx.beginPath()
        ctx.moveTo(row.a.x, row.a.z)
        ctx.lineTo(row.b.x, row.b.z)
        for (const extra of [0.41, 0.217, 0.092, 0.034]) {
          ctx.lineWidth = 2 * (radius + extra)
          ctx.strokeStyle = 'rgb(' + Math.round(56 - extra * 104) + ',0,0)'
          ctx.stroke()
        }
      }
    } else if (p.kind === 'bumper') {
      const r = p.width! * 0.5
      const glow = ctx.createRadialGradient(p.x, p.z, r * 0.82, p.x, p.z, r + 0.289)
      glow.addColorStop(0, '#f30000')
      glow.addColorStop(0.33, '#640000')
      glow.addColorStop(1, '#000000')
      ctx.fillStyle = glow
      ctx.fillRect(p.x - r - 0.3, p.z - r - 0.3, r * 2 + 0.6, r * 2 + 0.6)
    } else if (p.kind === 'wedge') {
      imprint(vertices(p), 93, 0.175)
    }
  }
  for (const p of c.hole.parts) {
    if (
      p.kind !== 'decor' ||
      !(p.decor === 'lantern' || p.decor === 'gardenLight' || p.decor === 'fire')
    )
      continue
    const radius = p.decor === 'fire' ? 2.63 : p.decor === 'gardenLight' ? 1.45 : 1.8
    const r = clamp((p.height ?? 1) * radius, 0.5, 4)
    const glow = ctx.createRadialGradient(p.x, p.z, 0, p.x, p.z, r)
    glow.addColorStop(0, '#00ff00')
    glow.addColorStop(0.33, '#007500')
    glow.addColorStop(0.65, '#001c00')
    glow.addColorStop(1, '#000000')
    ctx.fillStyle = glow
    ctx.fillRect(p.x - r, p.z - r, 2 * r, 2 * r)
  }
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  const bulbs = lightPlan(c.hole.parts, undefined, detail === 'high')
  if (bulbs) map.addEventListener('dispose', () => bulbs.ngBeamAtlas.value.dispose())
  return {
    ...bulbs,
    ngContact: { value: map },
    ngPlan: { value: new T.Vector4(3 - minX, 3 - minZ, k / canvas.width, k / canvas.height) },
  }
}
