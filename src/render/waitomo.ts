import * as T from 'three'
import { part, point, offset, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, place, tint } from './art'
import { sceneryBounds } from './clearance'
import { landscapeGrid, perimeter } from './coast'
import { local } from './objects/kit'
import { Ensemble, LightField, tau } from './landscape'
import type { Designer } from './types'

/** Subterranean Waitomo. A second, independently removable mesh seals
 * the vault in putting view without trapping a survey camera inside it. */
export const waitomo: Designer = (c, detail) => {
  const group = new T.Group(),
    vault = new T.Group(),
    near = detail !== 'low'
  const rnd = seeded(91617),
    b = sceneryBounds(c)
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const headroom = Math.max(8.35, c.bounds.maxY + 5.73)
  const crystals = new Ensemble(near),
    flow = new Art('flowstone')
  const worms = new LightField(),
    curtain = new LightField(),
    fibrils = new Art('filament')
  const perimeterAt = (u: number, v: number) => {
    const a = tau * u
    const radius =
      11.52 +
      2.67 * Math.sin(11 * a + 0.38 * v) +
      1.09 * Math.cos(23 * a + 1.12 * v) +
      0.515 * Math.sin(59 * a + 1.1 * v) +
      0.31 * Math.sin(126 * a + 0.6 * v) +
      0.47 * Math.cos(39 * v + 0.25 * Math.sin(a * 7)) -
      2.57 * Math.cos(tau * v)
    const p = perimeter(b, u, radius)
    p.y = WATER - 1.6 + v * (headroom + 7.61)
    return p
  }
  group.add(
    landscapeGrid(
      near ? 584 : 312,
      near ? 38 : 17,
      (u, v) => {
        const a = tau * u
        const mineral =
          0.73 +
          0.17 * Math.sin(a * 17 + 0.35 * v) +
          0.19 * Math.sin(88 * a + 0.36 * v) +
          0.061 * Math.cos(v * 47)
        return [perimeterAt(u, v), tint(v < 0.124 ? '#2798ae' : '#364061', mineral)]
      },
      'flowstone',
    ),
  )
  const ceiling = (x: number, z: number) => {
    const a = 0.736 * x + 0.41 * Math.cos(z * 0.71),
      b = 0.592 * z + 0.3 * Math.sin(x * 0.8)
    return (
      headroom +
      0.68 * Math.cos(a * 0.37) * Math.sin(b * 0.52) +
      1.08 * Math.sin(a + b * 0.579) +
      0.454 * Math.cos(a * 3) * Math.sin(b * 2.7) +
      0.16 * Math.sin(a * 7 + b * 9)
    )
  }
  const ceilingAt = (u: number, v: number) => {
    const x = minX - 22 + (maxX - minX + 44) * u,
      z = minZ - 22 + (maxZ - minZ + 44) * v
    return point(x, ceiling(x, z), z)
  }
  vault.add(
    landscapeGrid(
      near ? 134 : 78,
      near ? 126 : 74,
      (u, v) => {
        const p = ceilingAt(u, v)
        return [p, tint('#13213a', 0.92 + Math.cos(1.71 * p.x + p.z) * 0.27)]
      },
      'flowstone',
    ),
  )
  const level = near ? 84 : 42
  for (let i = 0; i < level; i++) {
    const u = i / level
    const p = perimeterAt(u, 0.24),
      column = perimeterAt(u, 0.64)
    const r = 0.83 + rnd() * 2.38
    p.y = WATER - 0.123
    crystals.kit.flowstone.put(
      'clod',
      p,
      2.4 * r,
      r * 1.12,
      r * 2.76,
      tint('#2c5170', 0.61 + 0.6 * rnd()),
      rnd() * tau,
    )
    if (i % 4 === 0) crystals.put('stalagmite', p, 3.8 + rnd() * 5.74, rnd() * 360, '#557692', false)
    if (i % 11 === 2) crystals.put('glowArch', p, 4.4 + 3.1 * rnd(), (90 * i) / level, '#42dfff', false)
    for (let j = 0; j < 7; j++) {
      const q = place(column, rnd() * 2.5 - 1.25, 0, rnd() * 2.5 - 1.25)
      const length = 3.03 + 6.32 * rnd(),
        w = r * (0.17 + rnd() * 0.531)
      flow.put('cone', q, w, length, w, tint('#384b65', 0.67 + 0.79 * rnd()), rnd(), Math.PI)
    }
    const root = perimeterAt(u, 0.28 + 0.38 * rnd())
    for (let k = 0; k < (near ? 36 : 19); k++) {
      const q = place(root, (rnd() - 0.5) * 3.1, 2.41 * (rnd() - 0.5), 3.1 * (rnd() - 0.5))
      const colour = i % 3 === 0 ? '#48fff8' : '#47a3ff'
      worms.add(q, colour, 0.22 + 0.62 * rnd(), rnd() * tau)
    }
  }
  const spikes = new Art('flowstone')
  // Clusters, gaps and long irregular strands of blue-green light.
  for (let i = 0; i < (near ? 233 : 122); i++) {
    const x = minX - 6 + rnd() * (maxX - minX + 12),
      z = minZ - 6 + rnd() * (maxZ - minZ + 12)
    const q = point(x, ceiling(x, z), z)
    const r = 0.281 + rnd() * 0.99,
      length = 1.65 + rnd() * 2.58
    spikes.put('cone', place(q, 0, 0.21), r, length, r * 1.08, '#192846', rnd(), Math.PI)
    const colour = i % 7 === 0 ? '#50ffdf' : i % 4 === 2 ? '#3385ff' : '#54caff'
    for (let j = 0; j < (near ? 32 : 19); j++) {
      const u = offset(q, rnd() * 360, rnd() * 3.12)
      u.y = ceiling(u.x, u.z) - rnd() * 0.65 - 0.94
      const pulse = rnd() * tau
      curtain.add(u, colour, 0.116 + 0.524 * rnd(), pulse)
      if (j % 8 !== 0) continue
      const len = rnd() * 1.27 + 0.34
      const lower = place(u, 0, -len)
      fibrils.beam(place(u, 0, 0.98), lower, 0.007, '#2ca6cf')
      for (let j = 0; j < 6; j++)
        curtain.add(place(u, 0, (-len * j) / 5), colour, 0.11 + 0.22 * rnd(), pulse + 0.14 * j)
    }
  }
  for (const [x, z, yaw] of [
    [cx - 4, minZ - 7, 0],
    [maxX + 7, cz + 2, 90],
    [cx + 7, maxZ + 7, 180],
    [minX - 7, cz - 6, -90],
  ]) {
    const p = {
      ...part('decor', 'falls' + x, x, z, WATER - 0.04, yaw),
      decor: 'waterfall' as const,
      height: headroom - 0.28,
    }
    crystals.kit.fall.add(local(crystals.kit, p, near))
    for (let i = 0; i < 28; i++)
      worms.add(
        offset(p, yaw, -1.7 + rnd(), rnd() * 4.7 - 2.35, 0.23 + rnd() * 0.27),
        '#33eaff',
        0.56 + 0.85 * rnd(),
        rnd() * tau,
      )
  }
  group.add(crystals.build(), worms.build())
  vault.add(flow.build(false), spikes.build(false), fibrils.build(false), curtain.build())
  group.add(vault)
  return {
    group,
    update(t) {
      vault.visible = !(t.inspect || t.survey || t.plan)
      crystals.kit.fall.update(t)
      worms.update(t)
      curtain.update(t)
    },
  }
}
