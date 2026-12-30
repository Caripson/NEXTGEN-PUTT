import {
  compile,
  floorAt,
  normalize,
  planeY,
  socketsFor,
  type Course,
  type Socket,
} from '../course/geometry'
import {
  arrange,
  moveBy,
  reflect,
  repeat,
  rotateAround,
  snapGroup,
  withinBounds as validCoordinates,
} from './selection'
import { isAnimal } from '../course/fauna'
import { openEnds, type Join, type Plan } from './route'
import type { Revision } from './followPath'
import { plantingHeight, followSoil } from './planting'
import { layerName, lockedChange, editableCopy } from './layers'
import { designBounds } from '../course/objects'
import { isPatch, validContour } from '../course/contour'
import type { Sculpt } from './sculpt'
import { MAX_PARTS } from '../course/format'
import {
  defaults,
  distance,
  isArc,
  isBackdrop,
  isTrack,
  newId,
  normalAngle,
  offset,
  part,
  point,
  type Conditions,
  type Hole,
  type Kind,
  type Part,
  type Point,
} from '../course/model'
import { nextLie, simulate, startBall, type Shot } from '../simulation/physics'
import { shotSeed } from '../simulation/world'
import { physicalPetals } from '../simulation/petals'
import { validate } from '../course/validate'

export interface Proof {
  signature: string
  player: string
  seed: number
  shots: Shot[]
  completed: number
}
// Preserve binary64 round trips when someone copies a successful test into holecheck.
export function proofArguments(proof: Pick<Proof, 'seed' | 'shots'>) {
  return ['--seed', proof.seed, ...proof.shots.flatMap((s) => ['--shot', s.yaw, s.power, s.tick])].join(
    ' ',
  )
}
export function completesCourse(c: Course, seed: number, shots: Shot[]) {
  if (
    !shots.length ||
    shots.length > 8 ||
    !Number.isInteger(seed) ||
    validate(c.hole, c).some((issue) => issue.fatal)
  )
    return false
  let ball = startBall(c),
    n = 0
  for (const [index, shot] of shots.entries()) {
    if (
      n >= 8 ||
      !Number.isFinite(shot.yaw) ||
      !Number.isInteger(shot.tick) ||
      shot.tick < 0 ||
      !(shot.power > 0 && shot.power <= 1)
    )
      return false
    const s = simulate(c, ball, shot, shotSeed(seed, 0, n))
    if (s.outcome === 'sunk') return index === shots.length - 1
    if (s.outcome === 'stopped') ball = nextLie(s)
    n += s.outcome === 'water' ? 2 : 1
  }
  return false
}
export interface Snapshot {
  hole: Hole
  selected?: string
  selection?: string[]
  proof?: Proof
}
export interface StudioView {
  focus: Point
  distance: number
  yaw: number
  pitch: number
  inspect: boolean
}
export const copyOf = (h: Hole, name: string): Hole => ({
  ...structuredClone(h),
  id: newId(),
  revision: 1,
  name: name.slice(0, 64),
})
export function emptyHole(name: string): Hole {
  return { id: newId(), revision: 1, name, par: 3, conditions: defaults(), parts: [] }
}
/** Include everything that changes play. Cosmetic edits and a title change preserve proof. */
export function signature(hole: Hole) {
  const conditions = {
    ...hole.conditions,
    turf: undefined,
    vegetation: undefined,
    lights: undefined,
    petalDrag: physicalPetals(hole.conditions) || undefined,
  }
  return JSON.stringify([
    conditions,
    hole.parts
      .filter((p) => !isBackdrop(p))
      .map((p) => ({ ...p, color: undefined, layer: undefined, locked: undefined })),
  ])
}
export function attach(p: Part, target: Socket, anchor = 0): Part {
  const local = socketsFor(p)[anchor]
  if (!local) return p
  const yaw = normalAngle(p.yaw + target.yaw + 180 - local.yaw)
  const moved = { ...p, yaw }
  const pin = socketsFor(moved)[anchor]
  return {
    ...moved,
    x: moved.x + target.x - pin.x,
    y: moved.y + target.y - pin.y,
    z: moved.z + target.z - pin.z,
  }
}
export function snapped(p: Part, course: Course, threshold = 0.57) {
  if (!isTrack(p)) return p
  let best = threshold,
    index = 0,
    fixed: Socket | undefined
  socketsFor(p).forEach((pin, i) => {
    for (const target of course.sockets) {
      if (target.id === p.id) continue
      const d = distance(pin, target) + Math.abs(normalAngle(target.yaw + 180 - pin.yaw)) * 0.001
      if (d < best) {
        best = d
        index = i
        fixed = target
      }
    }
  })
  return fixed ? attach(p, fixed, index) : p
}
function selectedFields(ids: readonly string[]) {
  return { selected: ids.at(-1), selection: ids.length > 1 ? [...ids] : undefined }
}
export const uniqueMarker = (kind: Kind) => kind === 'tee' || kind === 'cup'
export const atSurface = (c: Course, x: number, z: number, ceiling = Infinity) => {
  const f = floorAt(c, x, z, ceiling)
  return f ? planeY(f, x, z) : undefined
}

export class Draft {
  private before: Snapshot[] = []
  private after: Snapshot[] = []
  private editStart?: Snapshot
  private version: number
  private current: Snapshot
  private bound?: Course
  view: StudioView
  snap = true
  grid = true
  trace: Point[] = []
  showTrace = true
  onLocked: (piece: Part) => void = () => {}
  onChange: (saved: boolean) => void = () => {}
  constructor(hole: Hole, proof?: Proof) {
    this.current = {
      hole: structuredClone(hole),
      proof:
        proof?.signature === signature(hole) && completesCourse(compile(hole), proof.seed, proof.shots)
          ? proof
          : undefined,
    }
    this.version = hole.revision
    this.view = { focus: point(), distance: 12, yaw: 0, pitch: 0, inspect: false }
    this.fit(1)
  }
  get data() {
    return this.current
  }
  get hole() {
    return this.current.hole
  }
  get course() {
    return (this.bound ??= compile(this.hole))
  }
  get selected() {
    return this.hole.parts.find((p) => p.id === this.current.selected)
  }
  get ids(): readonly string[] {
    return this.current.selection ?? (this.current.selected ? [this.current.selected] : [])
  }
  get group() {
    const ids = new Set(this.ids)
    return this.hole.parts.filter((p) => ids.has(p.id))
  }
  get anyLocked() {
    return this.group.some((p) => p.locked)
  }
  get multiple() {
    return this.ids.length > 1
  }
  get canUndo() {
    return this.before.length > 0
  }
  get canRedo() {
    return this.after.length > 0
  }
  get verified() {
    return !!this.current.proof
  }
  get editing() {
    return !!this.editStart
  }
  select(id?: string) {
    this.current = { ...this.current, selected: id, selection: undefined }
    this.onChange(false)
  }
  selectMany(ids: readonly string[]) {
    const known = new Set(this.hole.parts.map((p) => p.id))
    this.current = {
      ...this.current,
      ...selectedFields([...new Set(ids)].filter((id) => known.has(id))),
    }
    this.onChange(false)
  }
  toggle(id: string) {
    this.selectMany(this.ids.includes(id) ? this.ids.filter((i) => i !== id) : [...this.ids, id])
  }
  fit(aspect: number, scenery = true, course = this.course) {
    const b = scenery ? designBounds(course) : course.bounds
    this.view.focus = point((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2)
    this.view.distance = Math.max(
      8,
      (b.maxZ - b.minZ + 2) * 1.32,
      ((b.maxX - b.minX + 2) / Math.max(0.15, aspect)) * 1.26,
    )
    this.onChange(false)
  }
  /** One drag, one undo item, independent of how many pointer events it took. */
  begin() {
    if (!this.editStart) this.editStart = this.current
  }
  finish(cancel = false) {
    const previous = this.editStart
    if (!previous) return
    this.editStart = undefined
    if (cancel) {
      this.current = previous
      this.bound = undefined
      this.onChange(false)
      return
    }
    if (previous.hole === this.hole || JSON.stringify(previous.hole) === JSON.stringify(this.hole))
      return
    const seated = followSoil(previous.hole, this.hole)
    if (seated !== this.hole) this.current = { ...this.current, hole: seated }
    this.before.push(previous)
    if (this.before.length > 100) this.before.shift()
    this.after = []
    this.changed()
  }
  private changed() {
    this.current = { ...this.current, hole: { ...this.hole, revision: ++this.version } }
    if (this.current.proof?.signature !== signature(this.hole)) this.current.proof = undefined
    this.bound = undefined
    this.onChange(true)
  }
  private transact(hole: Hole, selected?: string | readonly string[], management = false) {
    const blocked = !management && lockedChange(this.hole.parts, hole.parts)
    if (blocked) {
      this.onLocked(blocked)
      return false
    }
    const open = !!this.editStart
    if (!open) this.begin()
    const change =
      selected === undefined
        ? {}
        : selectedFields(typeof selected === 'string' ? (selected ? [selected] : []) : selected)
    this.current = { ...this.current, hole, ...change }
    this.bound = undefined
    if (!open) this.finish()
    else this.onChange(false)
    return true
  }
  private organize(ids: readonly string[], update: (piece: Part) => void) {
    if (!ids.length || this.editing) return false
    const selected = new Set(ids)
    const parts = this.hole.parts.map((piece) => {
      if (!selected.has(piece.id)) return piece
      const copy = { ...piece }
      update(copy)
      if (copy.layer === piece.layer && !!copy.locked === !!piece.locked) return piece
      return copy
    })
    if (parts.every((p, i) => p === this.hole.parts[i])) return false
    return this.transact({ ...this.hole, parts }, undefined, true)
  }
  assignLayer(name: string, ids = this.ids) {
    const value = layerName(name)
    if (!value && name) return false
    return this.organize(ids, (part) => {
      if (value) part.layer = value
      else delete part.layer
    })
  }
  lock(on: boolean, ids = this.ids) {
    return this.organize(ids, (part) => {
      if (on) part.locked = true
      else delete part.locked
    })
  }
  undo() {
    this.finish()
    const old = this.before.pop()
    if (!old) return
    this.after.push(this.current)
    this.current = old
    this.changed()
  }
  redo() {
    const next = this.after.pop()
    if (!next) return
    this.before.push(this.current)
    this.current = next
    this.changed()
  }
  restore(snapshot: Snapshot) {
    this.before.push(this.current)
    this.after = []
    this.current = structuredClone(snapshot)
    this.changed()
  }
  title(name: string) {
    this.transact({ ...this.hole, name: name.slice(0, 64) })
  }
  par(par: number) {
    this.transact({ ...this.hole, par })
  }
  conditions(diff: Partial<Conditions>) {
    this.transact({ ...this.hole, conditions: { ...this.hole.conditions, ...diff } })
  }
  add(kind: Kind, at: Point, target?: Socket, props: Partial<Part> = {}, positioned = false) {
    const old = uniqueMarker(kind) ? this.hole.parts.find((p) => p.kind === kind) : undefined
    if (this.hole.parts.length >= MAX_PARTS && !old) return
    let p = { ...part(kind, old?.id ?? newId(), at.x, at.z, at.y), ...props }
    if (old?.layer) p.layer = old.layer
    if (!positioned) {
      if (target && isTrack(p)) p = attach(p, target)
      else if (this.snap && isTrack(p)) p = snapped(p, this.course)
      else if (!isTrack(p) && p.kind !== 'island')
        p.y = atSurface(this.course, p.x, p.z) ?? plantingHeight(this.course, p) ?? p.y
    }
    if (!validCoordinates(p)) return
    let parts = old ? this.hole.parts.filter((q) => q.id !== old.id) : [...this.hole.parts]
    if (kind === 'tee' && !floorAt(this.course, p.x, p.z) && !old && parts.length < MAX_PARTS - 1) {
      const o = offset(p, p.yaw, -1)
      parts.push({ ...part('straight', newId(), o.x, o.z, p.y, p.yaw), walls: 7 })
    }
    parts = parts.concat(p)
    if (this.transact({ ...this.hole, parts }, p.id)) return p
  }
  sculpt(pad: Sculpt) {
    if (pad.course.hole !== this.hole || pad.dragging) return false
    const { parts, part, problem } = pad.plan
    if (!parts || !part || problem) return false
    return this.transact({ ...this.hole, parts }, part.id)
  }
  revisePath(update?: Revision) {
    if (!update || this.editing || update.source !== this.hole) return false
    const next = update.next
    if (next === this.hole) return true
    if (next.parts.length > MAX_PARTS || next.parts.some((p) => !validCoordinates(p))) return false
    const cup = next.parts.find((p) => p.kind === 'cup')
    if (!cup) return false
    return this.transact(next, cup.id)
  }
  /** Commit the preview as normal parts. Joining opens only the exact
   * end chosen for this extension, in the same undo item as the new track. */
  layPath(plan: Plan, join?: Join, target?: Join) {
    if (plan.problem || !plan.pieces.length || plan.pieces.length + this.hole.parts.length > MAX_PARTS)
      return false
    const pieces = plan.pieces.map((p) => ({ ...p, id: newId() }))
    if (
      pieces.some(
        (p) =>
          !validCoordinates(p) ||
          (uniqueMarker(p.kind) && this.hole.parts.some((q) => q.kind === p.kind)),
      )
    )
      return false
    const prior = openEnds(this.hole.parts, join, target)
    const next = { ...this.hole, parts: [...prior, ...pieces] }
    const selected = pieces.find((p) => p.kind === 'cup') ?? pieces.at(-1)!
    return this.transact(next, selected.id)
  }
  /** One brush gesture is one revision, save, rebuild and undo entry.
   * Each object remains a normal editable, independently movable part. */
  scatter(stamps: readonly Part[]) {
    const parts = [...this.hole.parts],
      c = this.course
    let selected: Part | undefined
    for (const piece of stamps) {
      if (parts.length >= MAX_PARTS) break
      if (piece.kind !== 'decor' || !piece.decor) continue
      const p = {
        ...piece,
        id: newId(),
        y: atSurface(c, piece.x, piece.z) ?? plantingHeight(c, piece) ?? piece.y,
      }
      if (!validCoordinates(p)) continue
      parts.push(p)
      selected = p
    }
    if (selected) this.transact({ ...this.hole, parts }, selected.id)
    return selected
  }
  /** The landscape overlay can only remove and add scenery or painted areas. Provisional
   * preview IDs never enter the author's file or the undo stack. */
  plant(added: readonly Part[], removed: ReadonlySet<string>) {
    const keep = this.hole.parts.filter(
      (p) => p.locked || (p.kind !== 'decor' && !isPatch(p)) || !removed.has(p.id),
    )
    if (
      added.length + keep.length > MAX_PARTS ||
      (keep.length === this.hole.parts.length && !added.length)
    )
      return false
    if (
      added.some(
        (p) =>
          !validCoordinates(p) ||
          (p.kind === 'decor' ? !p.decor : !isPatch(p) || !p.drape || !validContour(p)),
      )
    )
      return false
    const fresh = added.map((p) => ({ ...p, id: newId() }))
    this.transact(
      { ...this.hole, parts: [...keep, ...fresh] },
      fresh.map((p) => p.id),
    )
    return true
  }
  edit(changes: Partial<Part>, snap = false, surface?: Course) {
    const p = this.selected
    if (!p) return
    let next = { ...p, ...changes }
    if (snap && this.snap) next = snapped(next, surface ?? this.course)
    if (!validCoordinates(next)) return
    this.transact({ ...this.hole, parts: this.hole.parts.map((a) => (a.id === p.id ? next : a)) })
  }
  /** Replace the specified parts in-place in the ordered draft, in one transaction. */
  reshape(values: Part[]) {
    if (!values.length || values.some((p) => !validCoordinates(p))) return false
    const changes = new Map(values.map((p) => [p.id, p]))
    return this.transact({ ...this.hole, parts: this.hole.parts.map((p) => changes.get(p.id) ?? p) })
  }
  changeGroup(update: (p: Part) => Part) {
    return this.reshape(this.group.map(update))
  }
  translate(dx: number, dz: number, dy = 0, snap = false, surface?: Course) {
    const changes = moveBy(this.group, dx, dz, dy)
    return this.reshape(snap && this.snap ? snapGroup(changes, surface ?? this.course) : changes)
  }
  align(axis: 'x' | 'y' | 'z', space = false) {
    return this.reshape(arrange(this.group, axis, space))
  }
  /** Never discard an existing cup or tee or paste half of a group. */
  stamp(values: readonly Part[]) {
    const markers = new Set(this.hole.parts.filter((p) => uniqueMarker(p.kind)).map((p) => p.kind))
    const pieces: Part[] = []
    for (const p of values) {
      if (!validCoordinates(p)) return false
      if (uniqueMarker(p.kind)) {
        if (markers.has(p.kind)) continue
        markers.add(p.kind)
      }
      pieces.push(editableCopy(p, newId()))
    }
    if (!pieces.length || this.hole.parts.length + pieces.length > MAX_PARTS) return false
    this.transact(
      { ...this.hole, parts: [...this.hole.parts, ...pieces] },
      pieces.map((p) => p.id),
    )
    return true
  }
  copies(n: number, step: Point, angle = 0) {
    return this.stamp(
      repeat(
        this.group.filter((p) => !uniqueMarker(p.kind)),
        n,
        step,
        angle,
      ),
    )
  }
  move(ox: number, oz: number, surface = this.course) {
    const p = this.selected
    if (!p) return
    const unit = this.grid ? 0.05 : 0.001
    const x = Math.round(ox / unit) * unit,
      z = Math.round(oz / unit) * unit
    if (this.multiple) {
      this.translate(x - p.x, z - p.z, 0, true, surface)
      return
    }
    const base = atSurface(surface, x, z, p.y + 0.5) ?? atSurface(surface, x, z)
    const y =
      !isTrack(p) && p.kind !== 'island' && this.snap
        ? (base ?? plantingHeight(surface, { ...p, x, z }) ?? p.y)
        : p.y
    this.edit({ x, z, y }, true, surface)
  }
  rotate(degrees = 15) {
    if (this.multiple) {
      this.reshape(rotateAround(this.group, degrees))
      return
    }
    if (this.selected) this.edit({ yaw: normalAngle(this.selected.yaw + degrees) })
  }
  mirror() {
    if (this.multiple) {
      this.reshape(reflect(this.group))
      return
    }
    const p = this.selected
    if (!p) return
    const w = normalize(p).walls ?? 0
    const change: Partial<Part> = { mirror: !p.mirror }
    if (w) change.walls = (w & 12) | ((w & 1) << 1) | ((w & 2) >> 1)
    if (isArc(p)) change.turn = -(p.turn ?? 90)
    else if (p.speed && !p.route && !isAnimal(p)) change.speed = -p.speed
    else if (!p.route && !isTrack(p) && !isAnimal(p)) change.yaw = normalAngle(-p.yaw)
    this.edit(change)
  }
  duplicate() {
    if (this.multiple) {
      this.copies(1, point(0.55, 0, 0.55))
      return
    }
    const p = this.selected
    if (!p || uniqueMarker(p.kind) || this.hole.parts.length >= MAX_PARTS) return
    const socket = socketsFor(p)[1]
    const q = editableCopy(p, newId())
    const next = socket && this.snap ? attach(q, socket) : { ...q, x: q.x + 0.42, z: q.z + 0.42 }
    if (!validCoordinates(next)) return
    this.transact({ ...this.hole, parts: [...this.hole.parts, next] }, next.id)
  }
  remove() {
    if (!this.selected) return
    const ids = new Set(this.ids)
    this.transact({ ...this.hole, parts: this.hole.parts.filter((p) => !ids.has(p.id)) }, '')
  }
  verify(player: string, seed: number, shots: Shot[]) {
    if (!completesCourse(this.course, seed, shots)) return
    this.current = {
      ...this.current,
      proof: {
        player,
        seed,
        shots: structuredClone(shots),
        completed: Date.now(),
        signature: signature(this.hole),
      },
    }
    this.onChange(true)
  }
}
