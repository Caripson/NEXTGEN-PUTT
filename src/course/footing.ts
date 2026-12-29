/** Shore geometry is identical for the editor, rendering and dry impacts. */
import { WATER, floorAt, type Course } from './geometry'
import { DEG, type Point, type Part } from './model'
import { baseWidth, objects } from './objects'
import { nativeSoil, soilAt, type Soil } from './landform'
export interface Root extends Point {
  soil: Soil
  radius: number
  box?: { w: number; l: number; yaw: number }
}

/** Automatically seat new trees and buildings beside a raised lane. Older
 * files keep the author's original anchors until a base is explicitly chosen. */
export function footing(c: Course, p: Part): Root | 'pier' | 'plinth' | undefined {
  const kind = p.decor
  if (!kind || !p.mount || p.mount === 'none' || p.y <= WATER + 0.015) return
  const def = objects[kind]
  let base = p.mount
  if (base === 'auto') {
    const soil = soilAt(c, p.x, p.z)
    if (soil !== undefined && p.y <= soil + 0.03) return
    if (def.floating || floorAt(c, p.x, p.z, p.y + 0.02) || kind === 'lantern' || kind === 'butterfly')
      return
    if (
      kind === 'pyramid' ||
      kind === 'sphinx' ||
      (c.hole.conditions.place === 'giza' && ['obelisk', 'ruins'].includes(kind))
    ) {
      // Describe the footprint once. Sand follows all four corners even
      // along the long flank of a rotated plinth.
      const h = p.height ?? def.height
      const w = kind === 'pyramid' ? 0.76 : kind === 'sphinx' ? 0.343 : kind === 'ruins' ? 0.624 : 0.173
      const l = kind === 'sphinx' ? 0.882 : kind === 'ruins' ? 0.337 : w
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        radius: Math.max(0.31, Math.min(3.21, h * 0.49)),
        soil: 'sand',
        box: { w: h * w, l: h * l, yaw: p.yaw * DEG },
      }
    }
    if (kind === 'castle' || kind === 'hedge' || kind === 'tower') {
      const h = p.height ?? def.height
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        radius: Math.max(0.39, Math.min(3.21, h * (kind === 'castle' ? 0.48 : 0.31))),
        soil: 'moss',
        box: {
          w: h * (kind === 'castle' ? 0.67 : kind === 'tower' ? 0.16 : 0.98),
          l: h * (kind === 'castle' ? 0.469 : kind === 'tower' ? 0.16 : 0.27),
          yaw: p.yaw * DEG,
        },
      }
    }
    base =
      def.group === 'details' || def.group === 'waterfront' || kind === 'redHouse'
        ? 'pier'
        : def.group === 'buildings'
          ? 'plinth'
          : nativeSoil(c.hole.conditions.place)
  }

  if (base === 'pier' || base === 'plinth') return base
  return { x: p.x, y: p.y, z: p.z, radius: baseWidth(p, base) / 2, soil: base }
}
export function reachOf(p: Root) {
  const box = p.box
  const co = box ? Math.cos(box.yaw) : 0,
    si = box ? Math.sin(box.yaw) : 0

  const phase = p.x * 3.47 - p.z * 2.52

  return (x: number, z: number) => {
    const dx = x - p.x,
      dz = z - p.z
    const a = Math.atan2(dx, dz)
    const reach =
      1 +
      0.088 * Math.sin(a * 3 + phase) +
      0.055 * Math.cos(a * 7 - phase) +
      0.021 * Math.sin(a * 13 - 2 * phase)
    const u = box ? Math.max(0, Math.abs(dx * co + dz * si) - box.w) : dx
    const vEdge = box ? Math.max(0, Math.abs(dx * si - dz * co) - box.l) : dz
    const d = Math.sqrt(u * u + vEdge * vEdge) / (reach * p.radius)

    return d
  }
}
export function fillAt(p: Root, d: number) {
  const shore = p.soil === 'rock' ? 3.88 : 2.67
  const v = 1 - Math.min(1, Math.max(0, d - 0.16) / 0.91) ** shore

  return v
}
export function bankHeight(soil: Soil, level: number, x: number, z: number, v: number) {
  const skirt = WATER - Math.max(0.09, (level - WATER) * 0.215)
  const waves = Math.sin(9.4 * x + z * 2.38) * Math.cos(6.6 * z - 3.1 * x)
  const lift = soil === 'rock' ? 0.077 : 0.024
  const cap = level + 0.003
  return Math.min(cap, skirt + (cap - skirt) * v + lift * waves * 4 * v * (1 - v))
}
