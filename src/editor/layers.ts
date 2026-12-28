import { compile, type Course } from '../course/geometry'
import { localTitle } from '../course/format'
import { LAYER_NAME, type Part } from '../course/model'

/** One optional layer name per part. Plain names survive fragment export,
 * renumbering and passing through another Studio without dangling IDs. */
export function layerName(input: string) {
  return localTitle(input.normalize('NFC').replace(/\s+/gu, ' ').trim(), '', LAYER_NAME)
}
export function layers(parts: readonly Part[]) {
  const groups = new Map<string, Part[]>()
  for (const p of parts) {
    if (!p.layer) continue
    const arr = groups.get(p.layer)
    if (arr) arr.push(p)
    else groups.set(p.layer, [p])
  }
  return groups
}
export function sharedLayer(parts: readonly Part[]) {
  const name = parts[0]?.layer
  if (name && parts.every((p) => p.layer === name)) return name
}
/** Reject a compound edit in full if it would disturb even one locked
 * piece, including the end rail of a neighbour or a linked obstacle. */
export function lockedChange(previous: readonly Part[], next: readonly Part[]) {
  if (previous === next || !previous.some((p) => p.locked)) return
  const byId = new Map(next.map((p) => [p.id, p]))
  for (const p of previous) {
    if (!p.locked) continue
    const after = byId.get(p.id)
    if (!after || (p !== after && JSON.stringify(p) !== JSON.stringify(after))) return p
  }
}
export function editableCopy(piece: Part, id: string) {
  const p = { ...piece, id }
  delete p.locked
  return p
}

/** A plan is a non-destructive working view. Hiding the upper deck also
 * removes it from snapping and height picking, never from the saved model.
 * All game, measurement, timing and 3D views use the original course. */
export class PlanLayers {
  private cache?: { source: Course; visible: Course; ids: Set<string> }
  private names = new Set<string>()
  get size() {
    return this.names.size
  }
  hidden(name?: string) {
    return !!name && this.names.has(name)
  }
  toggle(name: string) {
    if (!this.names.delete(name)) this.names.add(name)
    this.cache = undefined
  }
  clear() {
    this.names.clear()
    this.cache = undefined
  }
  reveal(parts: readonly Part[]) {
    for (const p of parts) if (p.layer && this.names.delete(p.layer)) this.cache = undefined
  }
  filter(source: Course) {
    if (!this.names.size) return
    if (this.cache?.source === source) return this.cache
    const parts: Part[] = [],
      ids = new Set<string>()
    for (const piece of source.hole.parts) {
      if (this.hidden(piece.layer)) ids.add(piece.id)
      else parts.push(piece)
    }
    const visible = ids.size ? compile({ ...source.hole, parts }) : source
    this.cache = { source, visible, ids }
    return this.cache
  }
}
