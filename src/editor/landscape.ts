import { islands, soilAt } from '../course/landform'
import { isPatch, outline } from '../course/contour'
import { paintDecks, eraseDecks, type Nib } from './materialBrush'
import { MAX_PARTS } from '../course/format'
import { contains, paintSupport, trackSection, type Course, type Face } from '../course/geometry'
import {
  blend,
  clamp,
  distance,
  isTrack,
  offset,
  seeded,
  type Part,
  type Place,
  type Point,
} from '../course/model'
import { objects, type Decoration } from '../course/objects'
import { defaultsFor, reach, clearanceAboveGround } from './palette'
import { withinBounds } from './selection'

/** These are editable mixes, not new file types. A painted scene contains
 * only the same ordinary decorations the author can place individually. */
export const mixes = {
  tropics: ['palm', 'fern', 'wildflowers', 'rock', 'reeds'],
  gardens: ['bamboo', 'sakura', 'rock', 'gardenLight', 'fern'],
  coast: ['reeds', 'flowers', 'parasol', 'lounger', 'rock'],
  desert: ['dune', 'agave', 'ruins', 'cactus', 'pyramid', 'obelisk', 'sphinx'],
  cliffs: ['basalt', 'rock', 'islet', 'cliff', 'waterfall'],
  forest: ['pine', 'birch', 'fern', 'wildflowers', 'rock'],
  harbor: ['boat', 'longtail', 'buoy', 'dock', 'lotus', 'steamer'],
  city: ['skyscraper', 'gardenLight', 'hedge', 'palm', 'bench'],
  pagodas: ['stupa', 'acacia', 'lantern', 'palm', 'balloon', 'wildflowers'],
  cavern: ['glowArch', 'stalagmite', 'fern', 'waterfall', 'rock'],
  alpine: ['larch', 'birch', 'chapel', 'dock', 'pine', 'wildflowers'],
  fjord: ['rorbu', 'iceberg', 'boat', 'pine', 'rock', 'dock'],
  neon: ['neonSign', 'skyscraper', 'gardenLight', 'radioTower', 'bench'],
  bay: ['palm', 'parasol', 'lounger', 'cableCar', 'fern', 'boat', 'islet'],
} as const satisfies Record<string, readonly Decoration[]>
export type Mix = keyof typeof mixes
export const mixNames = Object.keys(mixes) as Mix[]
export function climate(place: Place): Mix {
  switch (place) {
    case 'giza':
    case 'wadi':
      return 'desert'
    case 'bagan':
      return 'pagodas'
    case 'rio':
      return 'bay'
    case 'kyoto':
      return 'gardens'
    case 'tokyo':
      return 'neon'
    case 'singapore':
      return 'city'
    case 'lofoten':
      return 'fjord'
    case 'stockholm':
      return 'harbor'
    case 'bled':
      return 'alpine'
    case 'highlands':
      return 'forest'
    case 'tylosand':
    case 'kinderdijk':
      return 'coast'
    case 'waitomo':
      return 'cavern'
    case 'vik':
      return 'cliffs'
    default:
      return 'tropics'
  }
}

export interface Style {
  nib?: Nib
  palette: Decoration[]
  radius: number
  density: number
  size: number
  variation: number
  margin: number
  level: number
  seed: number
  dry: boolean
  erase: boolean
}
export function landscapeDefaults(c: Course): Style {
  return {
    palette: [...mixes[climate(c.hole.conditions.place)]],
    radius: 2.4,
    density: 0.61,
    size: 0.9,
    variation: 0.29,
    margin: 0.31,
    level: clamp(c.tee.y, -0.6, 18),
    dry: c.hole.parts.some((p) => p.kind === 'island'),
    erase: false,
    seed: 42,
  }
}

const edgeDistance = (p: Point, a: Point, b: Point) => {
  const x = b.x - a.x,
    z = b.z - a.z
  const t = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1), 0, 1)
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t)
}
function faceHit(f: Face, p: Point, r: number) {
  const { a, b, c } = f
  if (
    p.x < Math.min(a.x, b.x, c.x) - r ||
    p.x > Math.max(a.x, b.x, c.x) + r ||
    p.z < Math.min(a.z, b.z, c.z) - r ||
    p.z > Math.max(a.z, b.z, c.z) + r
  )
    return false
  return (
    contains(f, p.x, p.z) ||
    edgeDistance(p, a, b) < r ||
    edgeDistance(p, b, c) < r ||
    edgeDistance(p, c, a) < r
  )
}

/** Keep all storeys clear, including the space over a jump. Query the actual
 * tessellation, so even the inside of a tight bank has the requested margin. */
export class Clearance {
  private cells = new Map<number, Face[]>()
  private jumps: { a: Point; b: Point; width: number }[] = []
  private obstacles: Part[] = []
  constructor(c: Course) {
    for (const f of c.faces)
      if (!f.roof) {
        const { a, b, c } = f
        const x0 = Math.floor(Math.min(a.x, b.x, c.x) / 5),
          x1 = Math.floor(Math.max(a.x, b.x, c.x) / 5)
        const z0 = Math.floor(Math.min(a.z, b.z, c.z) / 5),
          z1 = Math.floor(Math.max(a.z, b.z, c.z) / 5)
        for (let x = x0; x <= x1; x++)
          for (let z = z0; z <= z1; z++) {
            const key = x * 128 + z
            const list = this.cells.get(key)
            if (list) list.push(f)
            else this.cells.set(key, [f])
          }
      }
    for (const p of c.hole.parts) {
      if (p.kind === 'ramp') {
        const s = trackSection(p, 1)
        this.jumps.push({ a: s.center, b: offset(s.center, s.yaw, 9), width: (p.width ?? 1.8) * 0.5 })
      } else if (!isTrack(p) && p.kind !== 'decor' && p.kind !== 'island') this.obstacles.push(p)
    }
  }
  clear(p: Point, r: number) {
    for (const q of this.obstacles) if (distance(p, q) < r + reach(q)) return false
    for (const { a, b, width } of this.jumps) if (edgeDistance(p, a, b) < width + r) return false
    const x0 = Math.floor((p.x - r) / 5),
      x1 = Math.floor((p.x + r) / 5)
    const z0 = Math.floor((p.z - r) / 5),
      z1 = Math.floor((p.z + r) / 5)
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const list = this.cells.get(x * 128 + z)
        if (list?.some((f) => faceHit(f, p, r))) return false
      }
    return true
  }
}

export interface Layer {
  added: Part[]
  removed: Set<string>
}
const empty = (): Layer => ({ added: [], removed: new Set() })
export const painted = (base: Part[], layer: Layer) => [
  ...base.filter((p) => !layer.removed.has(p.id)),
  ...layer.added,
]
type Gesture = { path: Point[]; fill: boolean; style: Style }
interface Action {
  before: Layer
  after: Layer
  gesture: Gesture
  origin: Layer
}

const currentMix = (p: Decoration[]) => mixNames.find((m) => p.join('/') === mixes[m].join('/'))

/** A transaction is a stroke, never a pointer event. The undo stack and all
 * temporary IDs live only in this session. Applying flattens it to normal parts. */
export class Landscape {
  private before: Action[] = []
  private after: Action[] = []
  private layer = empty()
  private clear: Clearance
  private motion?: Gesture
  private count = 0
  private initial: Set<string>
  private border: Point[] = []
  private limit: number
  private prefix = 'foliage'
  nib: Nib = { material: 'rough', radius: 0.36 }
  style: Style
  missed = false
  constructor(readonly course: Course) {
    this.style = landscapeDefaults(course)
    this.clear = new Clearance(course)
    const parts = course.hole.parts
    this.limit = MAX_PARTS - parts.length
    this.initial = new Set(parts.map((p) => p.id))
    while (parts.some((p) => p.id.startsWith(this.prefix))) this.prefix += '_'
    for (const p of parts) {
      if (!isTrack(p)) continue
      if (p.kind === 'contour') {
        const rim = outline(p)
        for (let i = 0; i < rim.length; i++) {
          const a = rim[i],
            b = rim[(i + 1) % rim.length]
          const n = Math.ceil(distance(a, b) * 1.25)
          for (let j = 0; j < n; j++) this.border.push(blend(a, b, j / n))
        }
      } else if (p.kind === 'green') {
        for (let i = 0; i < 24; i++) this.border.push(offset(p, i * 15, (p.width ?? 4) / 2))
      } else {
        const n = Math.max(2, Math.ceil((p.length ?? 4) * 1.25))
        for (let i = 0; i <= n; i++) {
          const s = trackSection(p, i / n)
          this.border.push(s.left, s.right)
        }
      }
    }
  }
  get radius() {
    return this.style.nib?.radius ?? this.style.radius
  }
  setDeck(on: boolean) {
    this.cancel()
    this.style.nib = on ? this.nib : undefined
    this.missed = this.exhausted = this.style.erase = false
  }
  exhausted = false
  onTarget(c: Course, p: Part, target: string) {
    return isPatch(p) && (c.coatings.get(p.id) ?? paintSupport(c, p))?.id === target
  }
  get mix() {
    return currentMix(this.style.palette)
  }
  choose(mix: Mix) {
    this.style.palette = [...mixes[mix]]
    this.style.erase = false
  }
  toggle(tool: Decoration) {
    const p = this.style.palette
    if (p.includes(tool)) {
      if (p.length > 1) this.style.palette = p.filter((x) => x !== tool)
    } else if (p.length < 10) this.style.palette = [...p, tool]
    this.style.erase = false
  }
  get total() {
    return MAX_PARTS - this.limit + this.layer.added.length - this.layer.removed.size
  }
  get changed() {
    return !!(this.layer.added.length || this.layer.removed.size)
  }
  get result() {
    return this.layer
  }
  get parts() {
    return painted(this.course.hole.parts, this.layer)
  }
  get canUndo() {
    return this.before.length > 0
  }
  get canRedo() {
    return this.after.length > 0
  }
  get canFill() {
    return !this.style.nib && this.border.length > 0 && this.total < MAX_PARTS
  }
  get canVary() {
    const last = this.before.at(-1)?.gesture.style
    return (
      !!last &&
      !last.erase &&
      !!this.style.nib === !!last.nib &&
      this.style.nib?.target === last.nib?.target
    )
  }
  get stroke() {
    return this.motion?.path
  }
  start(p: Point) {
    this.exhausted = false
    this.missed = false
    this.motion = { style: structuredClone(this.style), fill: false, path: [p] }
  }
  extend(p: Point) {
    const path = this.stroke
    if (!path || path.length >= 480 || distance(p, path.at(-1)!) < 0.01) return
    path.push(p)
  }
  cancel() {
    this.motion = undefined
  }
  end() {
    const m = this.motion
    this.cancel()
    return !!m && this.apply(m)
  }
  fill() {
    if (!this.canFill) return false
    this.style.erase = false
    return this.apply({ fill: true, path: [], style: structuredClone(this.style) })
  }
  vary() {
    if (!this.canVary) return false
    const last = this.before.at(-1)!
    this.style.erase = false
    const spec = { ...last.gesture, style: structuredClone(this.style) }
    return this.apply(spec, last.origin)
  }
  undo() {
    this.cancel()
    const step = this.before.pop()
    if (step) {
      this.after.push(step)
      this.layer = step.before
    }
    this.missed = false
  }
  redo() {
    this.cancel()
    const step = this.after.pop()
    if (step) {
      this.before.push(step)
      this.layer = step.after
    }
    this.missed = false
  }
  private apply(gesture: Gesture, start = this.layer) {
    const style = gesture.style
    const existing = painted(this.course.hole.parts, start)
    const parts = existing.filter((p) => p.kind === 'decor')
    const added: Part[] = []
    const removed = new Set(start.removed)
    const random = seeded(style.seed)
    const maximum = Math.min(MAX_PARTS - existing.length, gesture.fill ? 64 : 48)
    const tightness = 1.36 - 0.69 * style.density
    const scatter = (site: Point, centre: boolean, selected?: Decoration) => {
      if (added.length >= maximum) return
      const kind = selected ?? style.palette[Math.floor(random() * style.palette.length)]
      const spec = objects[kind]
      const raw = spec.height * style.size * (1 + style.variation * (2 * random() - 1))
      const h = clamp(Math.round(raw * 100) / 100, 0.16, 12)
      const p = defaultsFor(kind)
      p.height = h
      if (!spec.floating) p.y = style.level
      const r = reach(p)
      const azimuth = random() * 360
      const radius = centre
        ? 0
        : gesture.fill
          ? r + style.margin + random() * style.radius
          : Math.sqrt(random()) * style.radius
      const target = offset(site, azimuth, radius)
      p.x = Math.round(target.x * 1000) / 1000
      p.z = Math.round(target.z * 1000) / 1000
      p.yaw = Math.round(random() * 360) - 180
      const soil = soilAt(this.course, p.x, p.z)
      if (spec.floating) {
        if (soil !== undefined) return
      } else if (soil !== undefined) p.y = soil
      else if (style.dry) return
      p.y += clearanceAboveGround(kind)
      if (!withinBounds(p) || !this.clear.clear(p, r + style.margin)) return
      if (selected && !this.border.some((q) => distance(q, p) <= r + style.margin + style.radius))
        return
      if (parts.some((q) => distance(q, p) < (reach(q) + r) * tightness)) return
      p.id = this.prefix + ++this.count
      parts.push(p)
      added.push(p)
    }
    if (style.nib) {
      if (style.erase) {
        const hit = eraseDecks(this.course, existing, gesture.path, style.nib)
        for (const id of hit) if (this.initial.has(id)) removed.add(id)
        added.push(...start.added.filter((p) => !hit.has(p.id)))
      } else {
        const strokes = paintDecks(
          this.course,
          gesture.path,
          style.nib,
          () => this.prefix + ++this.count,
          MAX_PARTS - existing.length,
        )
        this.exhausted = !strokes
        if (strokes) added.push(...strokes)
      }
    } else if (gesture.fill) {
      // Reserve a few wide positions on dry land before filling with
      // smaller plants. Test the actual crown width and the user's margin.
      // No plant can jump to a remote island outside the selected band.
      const tall = style.palette.filter((k) => !objects[k].floating && objects[k].height >= 1.8)
      if (style.dry && tall.length) {
        const beds = islands(this.course).flatMap((f) =>
          f.points.filter((q) => !q.cut && q.shelf > 0.53),
        )
        const capacity = Math.max(
          1,
          Math.min(8, Math.round(this.border.length * style.density * 0.083)),
        )
        const tries = Math.min(480, capacity * 66)
        for (
          let i = 0;
          beds.length && i < tries && added.length < capacity && added.length < maximum;
          i++
        ) {
          const site = beds[Math.floor(random() * beds.length)]
          scatter(site, true, tall[i % tall.length])
        }
      }
      // A shuffled perimeter pass gives short and long straights equal
      // coverage per metre without favouring the first part in the file.
      const attempts = Math.min(1200, Math.ceil(this.border.length * (0.7 + style.density * 3)))
      for (let i = 0; i < attempts && added.length < maximum; i++) {
        scatter(this.border[Math.floor(random() * this.border.length)], false)
      }
    } else {
      const path = gesture.path
      const spacing = Math.max(0.16, style.radius * 0.42)
      const samples = [path[0]]
      let left = spacing
      for (let i = 1; i < path.length && samples.length < 320; i++) {
        let a = path[i - 1]
        const b = path[i]
        let d = distance(a, b)
        while (d >= left && samples.length < 320) {
          a = blend(a, b, left / d)
          samples.push(a)
          left = spacing
          d = distance(a, b)
        }
        left -= d
      }
      if (style.erase) {
        const hit = new Set(
          parts
            .filter((p) => !p.locked && samples.some((q) => distance(p, q) <= style.radius))
            .map((p) => p.id),
        )
        for (const id of hit) if (this.initial.has(id)) removed.add(id)
        added.push(...start.added.filter((p) => !hit.has(p.id)))
      } else {
        const per = Math.max(1, Math.round((1 + style.density * 6) * style.radius * 0.93))
        for (const [i, p] of samples.entries()) {
          if (added.length >= maximum) break
          const attempts = i === 0 ? per + 3 : per
          for (let n = 0; n < attempts; n++) scatter(p, i === 0 && n === 0)
        }
      }
    }
    this.missed = style.erase
      ? removed.size === start.removed.size && added.length === start.added.length
      : !added.length
    if (this.missed) {
      if (!style.erase && !style.nib) this.style.seed = (style.seed + 1) >>> 0
      return false
    }
    const after = { added: style.erase ? added : [...start.added, ...added], removed }
    // Retain the stroke's baseline separately from the undo state. Re-rolling
    // many times replaces the last batch and never accumulates duplicates.
    this.before.push({ before: this.layer, after, gesture, origin: start })
    if (this.before.length > 64) this.before.shift()
    this.after = []
    this.layer = after
    if (!style.nib) this.style.seed = (style.seed + 1) >>> 0
    return true
  }
}
