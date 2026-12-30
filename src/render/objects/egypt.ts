import type { Point } from '../../course/model'
import type { Art, Paint } from '../art'

type Panel = (u: number, v: number, depth: number) => Point

const glaze = '#0a707a',
  midnight = '#213550',
  gold = '#ffd482',
  red = '#b9502e',
  umber = '#6d422d'

/** Painted reliefs. Coordinates in each register follow its support, including
 * the taper of the obelisks. Separate depths keep gold edging and inlay crisp. */
function inlay(art: Art, at: Panel) {
  function band(left: number, bottom: number, right: number, top: number, color: Paint, z = 1) {
    art.quad(at(left, bottom, z), at(right, bottom, z), at(right, top, z), at(left, top, z), color)
  }
  function disc(x: number, y: number, rx: number, ry: number, color: Paint, z: number, n = 14) {
    const rim = (i: number) =>
      at(x + rx * Math.cos((i * 2 * Math.PI) / n), y + ry * Math.sin((i * 2 * Math.PI) / n), z)
    const center = at(x, y, z)
    for (let i = 0; i < n; i++) art.tri(rim(i), rim(i + 1), center, color)
  }
  function feather(u: number, v: number, w: number, top: number, color: Paint, z: number) {
    art.tri(at(u, v, z), at(u + w * 0.22, v + (top - v) * 0.49, z), at(u + w, top, z), color)
  }
  return { band, disc, feather }
}

/** Sun, heron, rippling water and a lotus. Original motifs, no typeface. */
export function cartouche(art: Art, at: Panel, detailed: boolean) {
  const { band, disc, feather } = inlay(art, at)
  // Butt the upright borders into the horizontal gilt bars. Crossing
  // two different paints at the same depth made their corners sparkle.
  for (const s of [-1, 1]) {
    band(0.87 * s, 0.084, 0.91 * s, 0.935, umber)
    if (detailed) band(0.785 * s, 0.084, 0.823 * s, 0.935, gold)
  }
  for (const [y, c] of [
    [0.016, red],
    [0.037, midnight],
    [0.076, gold],
    [0.943, gold],
    [0.965, midnight],
    [0.989, red],
  ] as const) {
    band(-0.91, y - 0.008, 0.91, y + 0.008, c)
  }
  disc(0, 0.813, 0.449, 0.062, red, 2, detailed ? 18 : 8)
  if (detailed) {
    disc(0, 0.813, 0.346, 0.047, gold, 3)
    disc(0, 0.813, 0.279, 0.039, red, 4)
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI
      art.tri(
        at(0.506 * Math.cos(a), 0.813 + 0.068 * Math.sin(a), 2),
        at(0.528 * Math.cos(a + 0.12), 0.813 + 0.068 * Math.sin(a + 0.12), 2),
        at(0.726 * Math.cos(a), 0.813 + 0.102 * Math.sin(a), 2),
        umber,
      )
    }
  }
  // Crooked neck and a long tapered bill above an inlaid wing.
  art.quad(at(-0.042, 0.55, 2), at(0.16, 0.565, 2), at(-0.218, 0.708, 2), at(-0.35, 0.72, 2), midnight)
  art.tri(at(-0.68, 0.677, 3), at(-0.319, 0.694, 3), at(-0.343, 0.731, 3), umber)
  art.tri(at(-0.234, 0.608, 3), at(0.602, 0.656, 3), at(0.204, 0.509, 3), glaze)
  if (detailed) {
    disc(-0.274, 0.709, 0.116, 0.017, midnight, 4, 10)
    disc(-0.317, 0.714, 0.031, 0.0045, gold, 5, 7)
    for (let i = 0; i < 4; i++)
      art.tri(
        at(0.112, 0.593, 4),
        at(0.569 - i * 0.079, 0.652 - i * 0.03, 4),
        at(0.491 - i * 0.079, 0.641 - i * 0.03, 4),
        gold,
      )
  }
  for (const s of [-1, 1]) {
    band(0.142 + s * 0.073, 0.444, 0.186 + s * 0.073, 0.552, umber)
    band(0.023 + s * 0.073, 0.444, 0.181 + s * 0.073, 0.453, umber)
  }
  for (let j = 0; j < (detailed ? 2 : 1); j++) {
    for (let i = 0; i < 6; i++) {
      const u = -0.66 + i * 0.22,
        y = 0.356 + 0.038 * j
      const a = y + 0.022 * (i % 2),
        b = y + 0.022 * (1 - (i % 2))
      art.quad(
        at(u, a, 2),
        at(u + 0.222, b, 2),
        at(u + 0.222, b + 0.014, 2),
        at(u, a + 0.014, 2),
        glaze,
      )
    }
  }
  band(-0.048, 0.107, 0.048, 0.224, glaze)
  for (const s of [-1, 1]) {
    art.tri(at(-s * 0.076, 0.177, 2), at(0.57 * s, 0.237, 2), at(0.686 * s, 0.312, 2), glaze)
    if (detailed) {
      art.tri(at(0, 0.192, 3), at(0.243 * s, 0.301, 3), at(0.451 * s, 0.321, 3), gold)
      feather(0.15 * s, 0.125, 0.489 * s, 0.193, umber, 2)
    }
  }
  art.tri(at(-0.184, 0.239, 4), at(0, 0.336, 4), at(0.184, 0.239, 4), red)
}

/** Spread the winged sun to the exact width of each lintel. */
export function wing(art: Art, at: Panel, width: number, height: number, detailed: boolean) {
  const { disc, band } = inlay(art, at)
  band(-1, 0.11, 1, 0.89, midnight, 0)
  for (const y of [0.05, 0.91]) band(-1, y, 1, y + 0.062, gold, 1)
  const r = Math.min(0.215, (0.47 * height) / width)
  for (const s of [-1, 1]) {
    const x = (t: number) => (r * 0.66 + (0.92 - r * 0.66) * t) * s
    const base = (t: number) => 0.194 + 0.254 * Math.sin(1.5 * t)
    const crown = (t: number) => 0.672 + 0.159 * Math.sin(1.87 * t)
    const n = detailed ? 21 : 8
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 0.93) / n
      const color = i % 4 === 0 ? red : i % 2 ? gold : glaze
      art.quad(
        at(x(a), crown(a), 2),
        at(x(b), crown(b), 2),
        at(x(b + 0.068), base(b), 2),
        at(x(a + 0.071), base(a), 2),
        color,
      )
      art.quad(
        at(x(a), crown(a), 3),
        at(x(b), crown(b), 3),
        at(x(b), crown(b) + 0.055, 3),
        at(x(a), crown(a) + 0.055, 3),
        gold,
      )
    }
  }
  disc(0, 0.5, r, 0.48, gold, 4, 24)
  disc(0, 0.5, r * 0.86, 0.409, red, 5, 22)
  if (detailed) disc(0, 0.5, r * 0.618, 0.292, '#fa8b37', 6, 22)
}
