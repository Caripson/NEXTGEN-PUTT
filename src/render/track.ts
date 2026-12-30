import { deckBoundary, exposedDeck } from './surfaces/deck'
import * as T from 'three'
import { lightPlan } from './surfaces/practicals'
import { SceneryCut } from './clearance'
import {
  CUP,
  CUP_DEPTH,
  DECK,
  WATER,
  floorAt,
  normalize,
  planeY,
  phaseAt,
  type Course,
  type Wall,
} from '../course/geometry'
import {
  DEG,
  blend,
  direction,
  distance,
  offset,
  point,
  seeded,
  type Part,
  type Place,
  type Point,
  type Trim,
} from '../course/model'
import { hasCustomBody, isRotating, rotorRadius, slidePosition } from '../course/obstacles'
import { isClockwork } from '../course/kinematics'
import { clockworkModel } from './objects/clockwork'
import { postSpan, railJoints, type Cuts } from './objects/moulding'
import { ObstacleArt, slidingGuard } from './objects/obstacles'
import { DT } from '../simulation/world'
import { Art, markLayer, place, texture, tint, v3, type Paint } from './art'
import { islands, soilAt } from '../course/landform'
import { decor } from './props'
import { banks, type Root } from './objects/banks'
import { pier, edgeBoards } from './objects/pier'
import { foundation } from './objects/foundation'
import { WORLD_LAYER, MIRROR_LAYER, DECOR_LAYER, type Detail, type SceneTime } from './types'
import type { Materials } from './surfaces/library'
import { contact } from './surfaces/contact'
import { ground } from './surfaces/ground'
import { makePile } from './surfaces/pile'
import { petalLandings } from './particles/landings'
const trims: Record<Trim, string> = {
  wood: '#945631',
  brass: '#e39d3f',
  stone: '#a49284',
  rubber: '#255971',
}
// Cut stone takes its colour from the local rock, including the end posts.
const masonry: Partial<Record<Place, string>> = {
  tylosand: '#ab9681',
  stockholm: '#968585',
  vik: '#565665',
  kinderdijk: '#917262',
  madeira: '#837d77',
  wadi: '#b57453',
  kyoto: '#7d8277',
  krabi: '#a59678',
  bagan: '#ac674c',
  waitomo: '#6f7984',
  bled: '#958d83',
  lofoten: '#778491',
  giza: '#cb9e65',
  cenote: '#928975',
  highlands: '#817c75',
  rio: '#978678',
}
function edging(
  art: Art,
  edges: Record<Trim, Art>,
  w: Wall,
  high: boolean,
  rand: () => number,
  postsAt: Set<string>,
  site: Place,
  cuts?: Cuts,
) {
  if (hasCustomBody(w.owner.kind) || w.owner.kind === 'pendulum') return
  if (w.owner.kind === 'gate' && w.a.y > w.owner.y) return
  const { a, b, radius: r, height: h, trim } = w
  const width = 2 * r
  const center = blend(a, b, 0.5)
  const l = Math.hypot(w.vx, b.y - a.y, w.vz)
  const yaw = direction(a, b),
    az = yaw * DEG
  const ax = Math.atan2(b.y - a.y, distance(a, b))
  const color = trim === 'stone' ? (masonry[site] ?? trims.stone) : trims[trim]
  const body = edges[trim]
  const beam = (
    y: number,
    wide: number,
    depth: number,
    paint: Paint,
    len = Math.max(0.001, l - 0.004),
    at = center,
    batch = art,
  ) => {
    batch.put('box', place(at, 0, y), wide, depth, len, paint, az, ax)
  }
  if (l < 1e-4) return
  const tall = h > 0.38
  const top = Math.min(0.027, 0.247 * h)
  body.board(
    high ? 'rail' : 'box',
    place(center, 0, (h - top - 0.004) / 2),
    width,
    h - top + 0.004,
    l,
    tint(color, 0.94 + rand() * 0.1),
    az,
    ax,
    cuts,
  )
  body.board(
    high ? 'lip' : 'box',
    place(center, 0, h - top * 0.5),
    width * 1.03,
    top,
    l,
    tint(color, trim === 'brass' ? 1.32 : 1.41),
    az,
    ax,
    cuts,
  )
  if (h > 0.075) {
    // Recess the bands a little at exposed ends. The end grain and metal
    // otherwise share a plane even when the sides are correctly offset.
    const recess = Math.min(0.002, l * 0.05)
    const start = cuts?.[0] ? 0 : recess
    const end = cuts?.[1] ? 0 : recess
    const band = l - start - end
    const bandCenter = start === end ? center : blend(a, b, 0.5 + (start - end) / (2 * l))
    body.board(
      'box',
      place(bandCenter, 0, Math.min(0.04, 0.21 * h)),
      width + 0.004,
      Math.min(0.028, 0.16 * h),
      band,
      tint(color, 0.5),
      az,
      ax,
      cuts,
    )
    if (trim === 'wood' || trim === 'brass')
      edges.brass.board(
        'box',
        place(bandCenter, 0, h - Math.min(0.045, h * 0.43)),
        width + 0.005,
        0.0055,
        band,
        '#d69f5e',
        az,
        ax,
        cuts,
      )
  }
  if (tall && w.owner.kind === 'tunnel') beam(h * 0.54, width * 1.08, 0.18, '#724837')
  if (high && !tall && l > 0.56) {
    const n = Math.max(1, Math.round(l / 1.82))
    const inset = (i: 0 | 1) => Math.min(l * 0.43, 0.046 + Math.abs(cuts?.[i] ?? 0) * width * 0.55)
    const first = inset(0),
      last = l - inset(1)
    for (let i = 0; i <= n; i++) {
      const anchor = blend(a, b, (first + ((last - first) * i) / n) / l)
      // The strap wraps the rail. Its side develops a darker patina
      // while the cap catches the light on the polished brass.
      beam(h * 0.5, width * 1.065, h * 1.03, '#bc773c', 0.051, anchor, edges.brass)
      edges.brass.put(
        'lip',
        place(anchor, 0, h + 0.004),
        width * 1.096,
        0.013,
        0.049,
        '#eab457',
        az,
        ax,
      )
      for (const sign of [-1, 1]) {
        const boss = offset(anchor, yaw, 0, sign * width * 0.535, h * 0.69)
        art.put('round', boss, 0.015, 0.006, 0.015, '#ecbe72', az, 0, Math.PI / 2)
      }
      art.put('round', place(anchor, 0, h + 0.012), 0.019, 0.009, 0.019, '#49362d')
    }
  }
  if (l > postSpan || tall) {
    for (const p of [a, b]) {
      const key = [p.x, p.y, p.z, width, h].map((v) => Math.round(v * 10000)).join(',')
      if (postsAt.has(key)) continue
      postsAt.add(key)
      body.put('rod', place(p, 0, (h - 0.0025) * 0.5), width, h + 0.0075, width, color)
    }
  }
}
/** Draw only boundary fascias. Interior mesh edges never become bumpers. */
function platform(c: Course, art: Art, detail: Detail, posts: Art, clearance: Course) {
  const deck = [
    'krabi',
    'stockholm',
    'cenote',
    'waitomo',
    'bled',
    'lofoten',
    'rio',
    'highlands',
  ].includes(c.hole.conditions.place)
  const visible = exposedDeck(c)
  const edges = deckBoundary(visible)
  const down = (p: Point, n = DECK) => place(p, 0, -n)
  for (const { a, b, c } of visible) art.tri(down(c), down(b), down(a), deck ? '#663a28' : '#797475')
  // Adjacent bands form one continuous fascia. Drawing stripes on top
  // of a coplanar quad caused z-fighting along every edge of the deck.
  const outer = deck ? '#a9613b' : '#b4a58c'
  const lower = deck ? '#442e2f' : '#69606a'
  const paint = (depth: number) => tint(outer).lerp(tint(lower), depth / DECK)
  const bands = [
    [0, 0.029, outer, paint(0.029)],
    [0.029, 0.039, '#dda965', '#dda965'],
    [0.039, 0.112, paint(0.039), paint(0.112)],
    [0.112, 0.127, '#463237', '#463237'],
    [0.127, DECK, paint(0.127), lower],
  ] as const
  for (const [a, b] of edges) {
    for (const [start, end, upper, lower] of bands)
      art.quad(down(a, start), down(b, start), down(b, end), down(a, end), upper, lower)
  }
  // Painted stripes follow the exact faceted deck, including the last ramp lip.
  for (const { owner, sections } of c.strips) {
    if (owner.kind !== 'ramp' && owner.kind !== 'landing') continue
    const at = (u: number, v: number) => {
      const x = u * (sections.length - 1)
      const i = Math.min(sections.length - 2, Math.floor(x))
      const cross = (n: number) => blend(sections[n].left, sections[n].right, v)
      return place(blend(cross(i), cross(i + 1), x - i), 0, 0.0036)
    }
    if (owner.kind === 'ramp') {
      for (const mid of [0.51, 0.76]) {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            const edge = (t: number, d: number) =>
              at(mid - 0.131 * t + d, 0.5 + side * (0.04 + t * 0.241))
            const a = j / 4,
              b = (j + 1) / 4
            art.quad(edge(a, 0), edge(b, 0), edge(b, 0.059), edge(a, 0.059), '#ddbc68', '#fff3b6')
          }
        }
      }
      art.quad(at(0.974, 0.04), at(1, 0.04), at(1, 0.96), at(0.974, 0.96), '#e6b467')
    } else {
      // A landing below an exposed terrace also marks the direction of the drop.
      for (let d = 0.16; d < 7; d += 0.12) {
        const edge = offset(owner, owner.yaw, -d)
        const floor = floorAt(c, edge.x, edge.z)
        if (!floor) continue
        const height = planeY(floor, edge.x, edge.z)
        if (
          floor.owner.kind === 'straight' &&
          height > owner.y + 0.38 &&
          !floor.dx &&
          !floor.dz &&
          !floor.roof
        ) {
          edge.y = height + 0.003
          const paint = (x: number, z: number) => offset(edge, owner.yaw, -z, x)
          for (const k of [0.31, 0.59])
            for (const side of [-1, 1]) {
              const a = paint(0.028 * side, k),
                b = paint(0.32 * side, k + 0.136)
              const c1 = paint(0.32 * side, k + 0.22),
                e = paint(0.028 * side, k + 0.084)
              const visible = [a, b, c1, e].every(
                (p) => floorAt(c, p.x, p.z)?.owner.id === floor.owner.id,
              )
              if (visible) art.quad(a, b, c1, e, '#89e8da', '#60b5b4')
            }
        }
        break
      }
      const width = owner.width!,
        length = owner.length!
      const du = Math.min(0.04, 0.057 / length),
        dv = Math.min(0.04, 0.057 / width)
      for (const sign of [-1, 1]) {
        const v = sign > 0 ? 0.07 : 0.93
        const stripe = (u: number, r: number) => at(u, v + r * sign)
        const span = Math.min(0.17, 0.56 / width)
        const high = Math.min(0.24, 0.56 / length)
        art.quad(
          stripe(0.035, 0),
          stripe(0.035 + du, 0),
          stripe(0.035 + du, span),
          stripe(0.035, span),
          '#f8e6ab',
        )
        art.quad(
          stripe(0.035 + du, 0),
          stripe(high, 0),
          stripe(high, dv),
          stripe(0.035 + du, dv),
          '#ffdf95',
        )
      }
    }
  }
  if (!deck) return
  edgeBoards(c, art, detail)
  pier(c, posts, detail, clearance)
  return visible
}
function mechanics(c: Course, art: Art, root: T.Group, detail: Detail) {
  const obstacles = new ObstacleArt(c.hole.conditions.place === 'bagan')
  const arms: { base: T.Group; p: Part; drive?: (phase: number, time: SceneTime) => void }[] = []
  for (const raw of c.hole.parts) {
    const p = normalize(raw)
    if (hasCustomBody(p.kind)) obstacles.add(p, detail !== 'low')
    if (isClockwork(p.kind)) {
      const { base, drive } = clockworkModel(p, detail !== 'low')
      root.add(base)
      arms.push({ base, p, drive })
    }
    if (p.kind === 'slider') {
      const base = slidingGuard(p)
      root.add(base)
      arms.push({ base, p })
    }
    if (p.kind === 'gate') {
      const h = p.height!,
        width = p.width!
      art.put(
        'box',
        place(p, 0, h + 0.046),
        width + 0.45,
        0.15,
        0.45,
        p.color ?? '#9b4434',
        p.yaw * DEG,
      )
      art.put('box', place(p, 0, h + 0.153), width + 0.62, 0.074, 0.54, '#432f30', p.yaw * DEG)
      for (const sig of [-1, 1])
        art.put(
          'box',
          offset(p, p.yaw, 0, sig * (width / 2), h * 0.82),
          0.31,
          0.087,
          0.5,
          '#ffb35a',
          p.yaw * DEG,
        )
      if (!p.speed) continue
      const wheel = new Art()
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2
        const radial = (l: number, side: number) =>
          point(
            Math.sin(angle) * l + Math.cos(angle) * side,
            -Math.cos(angle) * l + Math.sin(angle) * side,
            0,
          )
        const tip = h - 0.02
        wheel.beam(point(), radial(tip, 0), 0.087, '#6b3328', 'box')
        // The stripe is part of the sail, sharing edges with both cream panels.
        // Scale the pattern down for short gates in Course Studio.
        const start = Math.min(0.16, tip * 0.5)
        const scale = Math.min(1, (tip - start) / 0.32)
        const edge = (r: number, side: number) => {
          const inner = side < 0 ? 0.095 : 0.098
          return radial(r, side * (inner + ((0.102 - inner) * (r - start)) / (tip - start)))
        }
        let from = start
        for (const [to, paint] of [
          [tip - 0.24 * scale, '#fff4d4'],
          [tip - 0.15 * scale, p.color ?? '#dd4b38'],
          [tip, '#fff4d4'],
        ] as const) {
          wheel.quad(edge(from, -1), edge(from, 1), edge(to, 1), edge(to, -1), paint)
          from = to
        }
        for (let j = 0; j < 6; j++) {
          const r = h * (0.26 + j * 0.128)
          wheel.beam(radial(r, -0.12), radial(r, 0.12), 0.018, '#ad723e')
        }
      }
      wheel.put('orb', point(), 0.33, 0.33, 0.23, '#d79948')
      const base = wheel.build()
      base.position.copy(v3(place(p, 0, h)))
      base.rotation.order = 'YXZ'
      base.rotation.y = -p.yaw * DEG
      root.add(base)
      arms.push({ base, p })
    }
    if (isRotating(p.kind)) {
      const arm = new Art(),
        len = p.length!,
        width = 2 * rotorRadius,
        h = p.height!
      if (p.kind === 'turnstile') {
        arm.put('box', point(0, h / 2), len, h, width, p.color ?? '#13727c')
        for (const s of [-1, 1]) {
          arm.put(
            'halfRound',
            point((s * len) / 2, h / 2),
            width,
            h,
            width,
            '#177c84',
            s < 0 ? Math.PI : 0,
          )
          arm.put('box', point(s * (len / 2 - 0.117), h / 2), 0.111, h + 0.008, 0.162, '#ffeabd')
        }
      }
      arm.put(
        'box',
        point(0, h / 2),
        width,
        h,
        len,
        p.kind === 'rotor' ? (p.color ?? '#eb5743') : '#d99b37',
      )
      arm.put('round', point(0, h / 2), 0.244, h * 1.3, 0.244, '#523c3e')
      for (const s of [-1, 1]) {
        arm.put(
          'halfRound',
          point(0, h / 2, (s * len) / 2),
          width,
          h,
          width,
          '#e34539',
          (s * Math.PI) / 2,
        )
        arm.put('box', point(0, h / 2, s * (len / 2 - 0.12)), 0.162, h + 0.008, 0.12, '#fff5db')
      }
      const base = arm.build()
      base.position.copy(v3(p))
      root.add(base)
      arms.push({ base, p })
    }
  }
  for (const { base } of arms) base.userData.shutter = true
  const roofs = obstacles.build(root)
  return (time: SceneTime) => {
    roofs.visible = !(time.plan || time.survey)
    for (const [index, { base, p, drive }] of arms.entries()) {
      const phase = time.phases?.[index] ?? phaseAt(p, time.tick * DT)
      if (drive) drive(phase, time)
      else if (p.kind === 'gate') base.rotation.z = phase * DEG
      else if (p.kind === 'slider') base.position.copy(v3(slidePosition(p, phase)))
      else base.rotation.y = -(p.yaw + phase) * DEG
    }
  }
}
function flag(c: Course, root: T.Group, holeNumber: number) {
  const hole = new T.Group()
  hole.position.copy(v3(c.cup))
  root.add(hole)
  const cup = new T.Mesh(
    new T.CylinderGeometry(CUP, CUP, CUP_DEPTH, 52, 1, true),
    new T.MeshBasicMaterial({ color: '#162335', side: T.BackSide }),
  )
  cup.position.y = -CUP_DEPTH / 2
  hole.add(cup)
  const ring = new T.Mesh(
    new T.RingGeometry(CUP - 0.003, CUP + 0.019, 64),
    new T.MeshStandardMaterial({ color: '#fff5da', roughness: 0.36 }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.003
  const base = new T.Mesh(
    new T.CircleGeometry(CUP, 48),
    new T.MeshBasicMaterial({ color: '#05131e', side: T.DoubleSide }),
  )
  base.rotation.x = -Math.PI / 2
  base.position.y = -CUP_DEPTH
  const bead = new T.Mesh(
    new T.TorusGeometry(CUP + 0.001, 0.0026, 6, 56),
    new T.MeshStandardMaterial({ color: '#d9b670', roughness: 0.31, metalness: 0.28 }),
  )
  bead.rotation.x = -Math.PI * 0.5
  bead.position.y = 0.003
  hole.add(ring, base, bead)
  const pole = new Art()
  const stripe = 0.229
  for (let j = 0; j < 9; j++) {
    const length = j === 0 ? CUP_DEPTH + 0.039 : stripe
    const centre = 0.039 + stripe * j - length / 2
    pole.put('rod', point(0, centre), 0.036, length, 0.036, j % 2 ? '#fff9e0' : '#21313e')
  }
  pole.put('orb', point(0, 1.916), 0.081, 0.081, 0.081, '#ffcc6d')
  const assembly = pole.build()
  hole.add(assembly)
  const map = texture(384, 246, (ctx) => {
    const dye = ctx.createLinearGradient(0, 0, 384, 145)
    dye.addColorStop(0, '#e7242e')
    dye.addColorStop(0.64, '#ff453c')
    dye.addColorStop(1, '#fb3731')
    ctx.fillStyle = dye
    ctx.fillRect(0, 0, 384, 246)
    ctx.fillStyle = '#ff9482'
    ctx.fillRect(15, 0, 5, 246)
    ctx.strokeStyle = '#ffae87'
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 3])
    ctx.strokeRect(25, 6, 352, 234)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'italic 900 182px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(holeNumber), 187, 136)
  })
  const cloth = new T.PlaneGeometry(0.804, 0.502, 32, 10)
  cloth.translate(0.426, 1.61, 0)
  const clothMaterial = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    emissive: '#fff2e5',
    emissiveIntensity: 0.261,
  })
  clothMaterial.userData.finish = 'cloth'
  clothMaterial.userData.numbered = true
  const banner = new T.Mesh(cloth, clothMaterial)
  banner.castShadow = true
  assembly.add(banner)
  const attr = cloth.getAttribute('position')
  const rest = attr.array.slice()
  return (time: SceneTime, hidePole: boolean) => {
    assembly.visible = !hidePole
    const wind = time.wind
    // Keep a continuous wave during gusts, even late in a round.
    const mean = c.hole.conditions.wind
    const t = time.reduced ? 0 : time.seconds * (3 + mean) + 0.28 * (wind.speed - mean)
    banner.rotation.y = Math.atan2(-wind.z, wind.x)
    const lift = 0.105 / (1 + wind.speed)
    for (let i = 0; i < attr.count; i++) {
      const x = rest[i * 3],
        y = rest[i * 3 + 1]
      const span = x - 0.024
      const flutter = Math.sin(t - 10.15 * span + 1.6 * y)
      const twist = Math.sin(t * 1.52 - 18.2 * span - 2.84 * y)
      const fold = Math.sin(22.7 * span - 2.13 * t + 4.4 * y)
      const curl = (y - 1.6) * Math.sin(1.63 * t + span * 7.5)
      attr.setXYZ(
        i,
        x - 0.019 * span * (2 - flutter + twist),
        y + (0.032 * flutter + 0.009 * fold - lift) * span,
        (0.101 * flutter + 0.034 * twist + 0.013 * fold + 0.105 * curl) * span,
      )
    }
    attr.needsUpdate = true
    cloth.computeVertexNormals()
  }
}
export function track(
  c: Course,
  detail: Detail,
  holeNumber: number,
  maps: Materials,
  surrounding?: Course,
) {
  const root = new T.Group(),
    art = new Art({ box: 'rail', round: 'alloy', rod: 'teak', mesh: 'teak' })
  const roots: Root[] = []
  const bases = new Art({
    block: 'rock',
    box: 'teak',
    rod: 'teak',
    round: 'teak',
  })
  const rand = seeded(353)
  const edges: Record<Trim, Art> = {
    wood: new Art('rail'),
    brass: new Art('brass'),
    stone: new Art('granite'),
    rubber: new Art('rubber'),
  }
  const postsAt = new Set<string>()
  const joints = railJoints(c.walls)
  for (const w of c.walls)
    edging(art, edges, w, detail !== 'low', rand, postsAt, c.hole.conditions.place, joints.get(w))
  for (const edge of Object.values(edges)) root.add(edge.build())
  // The posts terminate in the actual sea or a bank, even when a plan
  // draws the playable deck on a separate depth layer.
  const posts = new Art({ rod: 'pile', box: 'teak', hex: 'alloy' })
  const faces = platform(c, art, detail, posts, surrounding ?? c)
  const supports = posts.build()
  markLayer(supports, WORLD_LAYER)
  root.add(supports)
  for (const p of c.hole.parts) {
    if (p.kind === 'decor') foundation(surrounding ?? c, bases, p, roots)
    if (
      p.kind !== 'decor' ||
      p.decor !== 'lantern' ||
      (p.mount && p.mount !== 'auto') ||
      p.y <= WATER ||
      (soilAt(c, p.x, p.z) ?? -Infinity) >= p.y - 0.03 ||
      floorAt(c, p.x, p.z, p.y + 0.02)
    )
      continue
    const height = p.height ?? 0.7
    const width = height * 0.247
    // Both lamp posts extend below the mount. Seat the pile inside
    // the post where its cap stays clear of neighbouring deck edges.
    const top = p.y - Math.min(0.06, height * 0.1)
    const bottom = WATER - 0.1
    bases.put('round', point(p.x, (bottom + top) / 2, p.z), width, top - bottom, width, '#513530')
  }
  const move = mechanics(c, art, root, detail)
  const objects = decor(
    c.hole.parts.filter((p) => p.kind === 'decor'),
    detail !== 'low',
    undefined,
    surrounding ?? c,
  )
  const drawFlag = c.hole.parts.some((p) => p.kind === 'cup') ? flag(c, root, holeNumber) : undefined
  const plan = contact(c, detail)
  const petals = surrounding ? undefined : petalLandings(root, c)
  let aiming: Part | undefined
  const shore = banks(surrounding ?? c, roots, detail, islands(c))
  shore.traverse((node) => {
    if (node instanceof T.Mesh && node.material.clippingPlanes) node.material.userData.footprint = plan
  })
  objects.group.add(bases.build())
  // A cut through the foreground trees must never slice away the sand
  // supporting a ball at landfall.
  const cut = new SceneryCut(objects.group, c.hole.parts)
  objects.group.add(shore)
  markLayer(objects.group, DECOR_LAYER)
  // Keep author-made islands in the same depth pass as dunes and the sea.
  // Trees and buildings retain the inspection layer's foreground treatment.
  markLayer(shore, WORLD_LAYER)
  root.add(ground(c, detail, maps, plan, surrounding, faces), art.build(), objects.group)
  root.traverse((node) => {
    // The sea and a painted pool have separate depth passes in survey
    // and inspection. Each shoal must render with its own water plane.
    if (node.userData.underwater) node.layers.set(node.userData.underwater === 'pond' ? 0 : WORLD_LAYER)
    else {
      if (node.userData.pondPlant) node.layers.set(0)
      node.layers.enable(MIRROR_LAYER)
    }
    // Let the close, opaque lane populate the depth buffer before any
    // forest, water or sky behind it. Preserve all explicit overlay orders.
    if (node instanceof T.Mesh && !node.material.transparent && node.renderOrder === 0)
      node.renderOrder = -20
    if (plan.ngBeamAtlas && node instanceof T.Mesh && node.material.userData?.finish)
      node.material.userData.bulbs = { ngBeamAtlas: plan.ngBeamAtlas, ngBeamGrid: plan.ngBeamGrid }
  })
  return {
    group: root,
    pile: makePile(root, c, detail, maps, plan),
    cut,
    plan,
    update(t: SceneTime, hidePole: boolean) {
      // Re-target the existing atlas in-place while the user is dragging.
      // No wall, bank, or collision mesh needs rebuilding for this feedback.
      if (t.targeting !== aiming && plan.ngBeamAtlas && plan.ngBeamGrid) {
        aiming = t.targeting
        lightPlan(
          c.hole.parts.map((p) => (aiming && p.id === aiming.id ? aiming : p)),
          { ngBeamAtlas: plan.ngBeamAtlas, ngBeamGrid: plan.ngBeamGrid },
          detail === 'high',
        )
      }
      move(t)
      petals?.(t)
      objects.group.visible = !t.hideScenery
      if (objects.group.visible) objects.update(t, (t.ambience ?? c.hole.conditions).lights)
      drawFlag?.(t, hidePole)
    },
  }
}
