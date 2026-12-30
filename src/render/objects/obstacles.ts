import * as T from 'three'
import { DECK } from '../../course/geometry'
import { curb, passage, sliderRadius, vertices } from '../../course/obstacles'
import { DEG, offset, point, seeded, type Part, type Point } from '../../course/model'
import { cartouche, wing } from './egypt'
import { bastion } from './fort'
import { grotto } from './grotto'
import { Art, place, tint, type Paint } from '../art'

type At = (x: number, y: number, z: number) => Point

/** Shared stepped courses capped with beaten gold. Below a passage, the
 * structure splits into two matching piers at the exact collision edges. */
export function pyramid(
  art: Art,
  metallic: Art,
  at: At,
  yaw: number,
  base: number,
  w: number,
  l: number,
  h: number,
  c: Paint,
  rows = 12,
) {
  const dy = h / rows
  for (let i = 0; i < rows; i++) {
    const k = 1 - i / rows
    const body = i >= rows - 2 ? metallic : art
    body.put(
      'box',
      at(0, base + dy * (i + 0.48), 0),
      k * w,
      dy * 1.03,
      k * l,
      i >= rows - 2 ? '#fac45c' : tint(c, 0.87 + 0.11 * Math.cos(i * 9)),
      yaw,
    )
  }
  const top = base + h
  for (let i = 0; i < 4; i++) {
    const corner = (index: number) =>
      at(
        (([1, 1, -1, -1][index % 4] * w) / rows) * 0.5,
        top,
        (([-1, 1, 1, -1][index % 4] * l) / rows) * 0.5,
      )
    metallic.tri(corner(i), corner(i + 1), at(0, top + dy, 0), '#ffd96a')
  }
}

/** Batch identical materials across many editable obstacles. Keep roofs in a
 * separate layer so the player can read the hidden lane from above. */
export class ObstacleArt {
  constructor(private temple = false) {}
  private piers = new Art({
    round: 'ashlar',
    halfRound: 'ashlar',
    box: 'ashlar',
    block: 'rock',
    clod: 'rock',
    crown: 'leaves',
    stone: 'rock',
  })
  private chamber = new Art('chamber')
  private limestone = new Art('limestone')
  private vault = new Art('limestone')
  private ornateCount = 0
  private trim = new Art('alloy')
  private gear = new Art('paint')
  private grottoWall = new Art('flowstone')
  private moss = new Art('hedge')
  private rock = new Art('flowstone')
  private cap = new Art({
    box: 'ashlar',
    round: 'ashlar',
    clod: 'rock',
    block: 'rock',
    crown: 'leaves',
    cone: 'rock',
    rod: 'teak',
  })
  private top = new Art('alloy')
  private crystal = new Art('quartz')
  add(p: Part, detail: boolean) {
    if (p.kind === 'bumper') {
      const h = p.height!,
        w = p.width!
      for (const [y, height, width, color] of [
        [0.046, 0.092, 0.9, '#354152'],
        [0.46, 0.75, 1, p.color ?? '#b02d3f'],
        [0.45, 0.29, 1.008, '#fff2cd'],
        [0.84, 0.12, 0.98, '#442e40'],
        [0.936, 0.124, 0.89, '#ffb642'],
        [1, 0.021, 0.73, '#fc5346'],
        [1.015, 0.026, 0.26, '#ffdd9b'],
      ] as const)
        this.gear.put('round', place(p, 0, h * y), w * width, h * height, w * width, color)
      for (let i = 0; i < 8; i++)
        this.trim.put(
          'rod',
          offset(p, p.yaw + i * 45, w * 0.389, 0, h * 0.999),
          w * 0.05,
          h * 0.04,
          w * 0.05,
          '#833c2a',
        )
    } else if (p.kind === 'wedge') {
      const pts = vertices(p)
      const top = pts.map((q) => place(q, 0, p.height))
      // The three brass studs stand just proud of the triangular plate.
      const studH = p.height! + 0.005
      this.trim.tri(top[0], top[1], top[2], p.color ?? '#e7a74f')
      for (let i = 0; i < 3; i++) {
        const a = pts[i],
          b = pts[(i + 1) % 3]
        this.trim.put('round', place(a, 0, studH / 2), 2 * curb, studH, 2 * curb, '#ffdd8e')
        const edge = (t: number) => [place(a, 0, p.height! * t), place(b, 0, p.height! * t)] as const
        this.trim.quad(...edge(0), top[(i + 1) % 3], top[i], '#6c3e1b', '#ffc861')
        this.trim.beam(...edge(0.92), curb * 2, '#ffdd8e')
        this.gear.beam(...edge(0.4), curb * 2, '#a63d22')
      }
    } else this.portal(p, detail)
  }
  private portal(p: Part, detail: boolean) {
    const { at, radius: r, side: x, half: z, jambs, roof } = passage(p)
    const h = p.height!,
      a = p.yaw * DEG
    const cave = p.kind === 'cave',
      egypt = p.kind === 'pyramidGate'
    const color = p.color ?? (cave ? '#77695b' : egypt ? '#dfb56f' : '#a59587')
    const ornate = !cave && detail && this.ornateCount++ < 10
    const span = 2 * (x + r)
    // Keep the pier crowns clear of the overlapping flat lintel.
    const pierH = h + DECK + (cave ? 0 : 0.005)
    // Passage depth runs along local -Z. Only the outward halves are
    // exposed, leaving a single top surface when plan view hides the roof.
    const facing = (dir: number) => a - (dir * Math.PI) / 2
    const rnd = seeded(Math.round(p.width! * 210))
    for (const [i, s] of [-1, 1].entries()) {
      const jamb = jambs[i]
      const endAt = (dir: number, y: number) => place(dir < 0 ? jamb.a : jamb.b, 0, y)
      // Full contact face and rounded ends, following the two physics capsules.
      const solid = cave ? this.grottoWall : egypt ? this.limestone : this.piers
      solid.put(
        'box',
        at(x * s, pierH / 2, 0),
        2 * r,
        pierH,
        (z - r) * 2,
        tint(color, cave ? 0.48 : 0.93),
        a,
      )
      for (const dir of [-1, 1])
        solid.put('halfRound', endAt(dir, pierH / 2), r * 2, pierH, r * 2, color, facing(dir))
      if (cave) {
        grotto(p, s, detail, color, rnd, this.grottoWall, this.rock, this.moss, this.crystal)
      } else if (egypt && this.temple) {
        // The socket follows the same pair of contact cylinders. Keep the
        // carved lotus entirely on their outer faces.
        for (const dir of [-1, 1]) {
          const q = (y: number) => endAt(dir, y * h)
          for (const y of [0.07, 0.12, 0.87, 0.91, 0.97]) {
            this.trim.put(
              'halfRound',
              q(y),
              r * 2.013,
              0.034 * h,
              r * 2.013,
              y === 0.91 ? '#852b19' : '#f6b134',
              facing(dir),
            )
          }
          for (let k = 0; k < 8; k++) {
            const l = (k * Math.PI) / 4
            const pt = (a: number, b: number) =>
              at(s * x + Math.sin(a) * r * b, h * 0.513 + Math.cos(a) * r * b, dir * (z + 0.006))
            this.trim.quad(
              pt(l, 0.062),
              pt(l - 0.372, 0.394),
              pt(l, 0.78),
              pt(l + 0.372, 0.394),
              '#ed8d19',
              '#ffdc6b',
            )
          }
          for (const y of [0.212, 0.766]) {
            this.trim.put('halfRound', q(y), 2.017 * r, 0.017 * h, 2.017 * r, '#ffb54b', facing(dir))
          }
        }
      } else if (egypt) {
        for (const dir of [-1, 1]) {
          // A back-cut tablet follows the rounded jamb. Its gilding stops
          // well inside the contact edge on either side of the opening.
          for (const y of [0.049, 0.115, 0.867, 0.97]) {
            const w = r * (y < 0.08 ? 2.013 : 2.009)
            this.trim.put(
              'halfRound',
              endAt(dir, y * h),
              w,
              h * (y === 0.97 ? 0.059 : 0.041),
              w,
              y > 0.94 || y < 0.09 ? '#fad380' : '#22545b',
              facing(dir),
            )
          }
          this.limestone.put(
            'box',
            at(s * x, h * 0.494, dir * (z - r * 0.086)),
            1.126 * r,
            h * 0.686,
            r * 0.189,
            tint(color, 1.151),
            a,
          )
          cartouche(
            this.trim,
            (u, t, d) =>
              at(
                s * x + r * u * 0.524 * dir,
                h * (0.153 + 0.682 * t),
                dir * (z + r * (0.009 + 0.0043 * d)),
              ),
            ornate,
          )
        }
      } else {
        for (const end of [-1, 1]) {
          bastion(
            this.piers,
            this.cap,
            this.trim,
            this.chamber,
            at(s * x, 0, end * (z - r)),
            p.yaw + (end < 0 ? 180 : 0),
            r,
            pierH,
            color,
            ornate,
          )
        }
      }
    }
    if (cave) {
      for (const { x0, x1, y0, y1 } of roof) {
        this.rock.quad(at(x0, y0, -z), at(x1, y1, -z), at(x1, y1, z), at(x0, y0, z), tint(color, 0.426))
        for (const end of [-z, z]) {
          this.rock.quad(
            at(x0, y0, end),
            at(x1, y1, end),
            at(x1, h + DECK, end),
            at(x0, h + DECK, end),
            tint(color, 0.677),
            tint(color, 0.903),
          )
          // Broken strata rise from the same arch that deflects a high jump.
          const depth = h + DECK - y1
          this.rock.put(
            'clod',
            at((x0 + x1) * 0.5, Math.max(y0, y1) + depth * 0.54, end),
            Math.abs(x1 - x0) * 2.1,
            depth * 0.962,
            r * 0.99,
            tint(color, 0.78 + rnd() * 0.34),
            a,
          )
        }
      }
    } else
      (egypt ? this.vault : this.cap).put(
        'box',
        at(0, h + DECK / 2, 0),
        span - 2 * r,
        DECK,
        z * 2,
        tint(color, 0.8),
        a,
      )
    if (egypt && this.temple) {
      const base = h + DECK
      for (let j = 0; j < 3; j++) {
        const w = span * (1.021 - 0.214 * j)
        const y = base + j * 0.155
        this.vault.put(
          'box',
          at(0, y + 0.069, 0),
          w,
          0.142,
          1.87 * z * (1 - 0.21 * j),
          tint(color, 0.81),
          a,
        )
        this.top.put(
          'box',
          at(0, y + 0.142, 0),
          w + 0.077,
          0.046,
          1.91 * z * (1 - 0.21 * j),
          '#eea332',
          a,
        )
        for (const side of [-1, 1])
          for (const dir of [-1, 1]) {
            this.top.put(
              'cone',
              at(side * w * 0.48, y + 0.238, dir * z * (0.89 - j * 0.19)),
              0.089,
              0.216,
              0.089,
              '#ffcf53',
              a,
            )
          }
      }
      this.top.put('sphere', at(0, base + 0.541, 0), 0.52, 0.342, 0.52, '#ebb332')
      this.top.put('cone', at(0, base + 0.837, 0), 0.338, 0.558, 0.338, '#ffd13c')
    } else if (egypt) {
      pyramid(this.vault, this.top, at, a, h + DECK, span, z * 2, span * 0.343, color, 12)
      for (const end of [-1, 1]) {
        this.vault.put(
          'box',
          at(0, h + 0.5 * DECK, end * z),
          2 * x,
          0.99 * DECK,
          0.051,
          tint(color, 1.03),
          a,
        )
        wing(
          this.top,
          (u, v, d) => at(u * x, h + v * DECK, end * (z + 0.028 + 0.0016 * d)),
          x,
          DECK,
          ornate,
        )
      }
    } else if (!cave) {
      const n = Math.max(2, Math.min(16, Math.round(p.width! / 0.238)))
      for (let j = 0; j < n; j++)
        for (const end of [-1, 1]) {
          this.cap.put(
            'box',
            at(((j + 0.5) / n - 0.5) * p.width!, h + DECK * 1.5, end * z * 0.82),
            (0.57 * p.width!) / n,
            DECK,
            0.3 * z,
            color,
            a,
          )
        }
    }
  }
  build(root: T.Group) {
    const high = new T.Group()
    high.add(
      this.vault.build(),
      this.cap.build(),
      this.top.build(),
      this.rock.build(),
      this.moss.build(),
    )
    root.add(
      this.grottoWall.build(),
      this.piers.build(),
      this.chamber.build(),
      this.limestone.build(),
      this.gear.build(),
      this.trim.build(),
      high,
      this.crystal.build(false),
    )
    return high
  }
}

export function slidingGuard(p: Part) {
  const art = new Art({ rod: 'alloy', round: 'paint', box: 'paint' })
  const h = p.height!,
    span = p.length!,
    r = sliderRadius
  art.put('box', point(0, h / 2), span, h, r * 2, p.color ?? '#c83235')
  for (const s of [-1, 1]) {
    art.put('halfRound', point(s * span * 0.5, h / 2), r * 2, h, r * 2, '#833430', s < 0 ? Math.PI : 0)
    for (const k of [0.1, 0.89])
      art.put('round', point(s * span * 0.5, h * k), r * 2.018, 0.16 * h, r * 2.018, '#e1ac59')
    for (const x of [0.1, 0.28])
      art.put(
        'box',
        point(s * x * span, 0.5 * h),
        span * 0.084,
        h * 1.01,
        r * 2.014,
        '#ffe9a7',
        0,
        0,
        s * 0.14,
      )
  }
  const base = art.build()
  base.rotation.y = -p.yaw * DEG
  return base
}
