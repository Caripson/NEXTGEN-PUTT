import { localTitle, MAX_HOLES } from '../course/format'
import { newId, type Hole } from '../course/model'
import { ready } from '../rules/setup'
import { copyOf } from './draft'

/** One saved round is a snapshot, even if a hole is used more than once.
 * Only unfinished arrangements can be resumed under their existing ID. */
export interface RoundFile {
  id: string
  name: string
  holes: Hole[]
  draft?: true
  focus?: number
}

type Order = { holes: Hole[]; focus: number }
const valid = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n

export class Arranger {
  private state: Order
  private past: Order[] = []
  private future: Order[] = []
  private editing?: { id: string; changed: boolean }
  private written = false
  readonly id: string
  name: string
  onChange: () => void = () => {}

  constructor(label: string, source?: RoundFile) {
    this.id = source?.draft ? source.id : newId()
    this.name = localTitle(label, source?.name || 'NEXTGEN PUTT')
    const holes = structuredClone(source?.holes ?? [])
    const at = source?.focus ?? 0
    this.state = { holes, focus: valid(at, holes.length) ? at : holes.length ? 0 : -1 }
    this.written = !!source?.draft
  }

  get holes() {
    return this.state.holes
  }
  get focus() {
    return this.state.focus
  }
  get selected() {
    return this.holes[this.focus]
  }
  get full() {
    return this.holes.length >= MAX_HOLES
  }
  get par() {
    return this.holes.reduce((total, h) => total + h.par, 0)
  }
  get playable() {
    return !!this.holes.length && this.holes.every(ready)
  }
  get canUndo() {
    return !!this.past.length
  }
  get canRedo() {
    return !!this.future.length
  }
  get inEditor() {
    return !!this.editing
  }
  get dirty() {
    return this.written && !!this.holes.length
  }
  file(final = false): RoundFile {
    const { id, name, holes, focus } = this
    return final ? { id, name, holes } : { id, name, holes, focus, draft: true }
  }
  private changed() {
    this.written = true
    this.onChange()
  }
  title(name: string) {
    const next = localTitle(name, this.name)
    if (next === this.name) return
    this.name = next
    if (this.holes.length) this.changed()
  }
  select(i: number) {
    if (this.editing || i === this.focus || !valid(i, this.holes.length)) return
    this.state = { ...this.state, focus: i }
    if (this.dirty) this.onChange()
  }
  private apply(holes: Hole[], focus: number) {
    this.past.push(this.state)
    if (this.past.length > 60) this.past.shift()
    this.future = []
    this.state = { holes, focus }
    this.changed()
  }
  undo() {
    if (this.editing || !this.canUndo) return
    this.future.push(this.state)
    this.state = this.past.pop()!
    this.changed()
  }
  redo() {
    if (this.editing || !this.canRedo) return
    this.past.push(this.state)
    this.state = this.future.pop()!
    this.changed()
  }
  add(h: Hole, replace = false) {
    if (this.editing || (replace ? !this.selected : this.full)) return
    const holes = [...this.holes]
    const focus = replace ? this.focus : holes.length
    holes[focus] = structuredClone(h)
    this.apply(holes, focus)
  }
  duplicate() {
    if (this.editing || this.full || !this.selected) return
    const holes = [...this.holes]
    const focus = this.focus + 1
    holes.splice(focus, 0, copyOf(this.selected, this.selected.name))
    this.apply(holes, focus)
  }
  remove() {
    if (this.editing || !this.selected) return
    const holes = this.holes.filter((_, i) => i !== this.focus)
    this.apply(holes, Math.min(this.focus, holes.length - 1))
  }
  move(from: number, to: number) {
    const holes = [...this.holes]
    if (this.editing || from === to || !valid(from, holes.length) || !valid(to, holes.length)) return
    holes.splice(to, 0, holes.splice(from, 1)[0])
    this.apply(holes, to)
  }
  /** An editor visit gets a fresh personal hole. Capture its revisions
   * as they are saved but keep the entire visit as one undoable edit. */
  beginEdit() {
    if (this.editing || !this.selected) return
    const h = copyOf(this.selected, this.selected.name)
    this.editing = { id: h.id, changed: false }
    return h
  }
  capture(h: Hole) {
    const session = this.editing
    if (!session || session.id !== h.id) return
    const holes = [...this.holes]
    holes[this.focus] = structuredClone(h)
    if (!session.changed) {
      session.changed = true
      this.apply(holes, this.focus)
    } else {
      this.state = { holes, focus: this.focus }
      this.changed()
    }
  }
  endEdit() {
    this.editing = undefined
  }
}
