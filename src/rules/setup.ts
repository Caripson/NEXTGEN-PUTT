import { playable } from '../course/validate'
import { isExpedition, tourPlaces, type Hole } from '../course/model'
import { colors, patterns } from './styles'
import type { Player } from './match'
const accepted = new WeakMap<Hole, boolean>()
export function ready(h: Hole) {
  if (!accepted.has(h)) accepted.set(h, playable(h))
  return accepted.get(h)!
}
export type ListMode = 'one' | 'three' | 'nine' | 'expedition' | 'all' | 'custom'
export function participant(index: number, label: string, computer = false): Player {
  return {
    name: (computer ? 'CPU' : label) + ' ' + (index + 1),
    color: colors[index % colors.length],
    pattern: patterns[index % patterns.length],
    cpu: computer ? 'Club' : undefined,
  }
}
export class Setup {
  selected = 0
  focus = 0
  mode: ListMode
  queue: Hole[] = []
  players: Player[]
  listName = ''
  constructor(
    public tour: boolean,
    public originals: Hole[],
    public personal: Hole[],
    name: string,
    custom?: Hole[],
  ) {
    this.players = [participant(0, name)]
    if (!tour) this.players.push(participant(1, name, true))
    this.mode = tour
      ? this.grand
        ? 'all'
        : this.expedition
          ? 'expedition'
          : 'nine'
      : custom
        ? 'custom'
        : 'one'
    this.queue = custom ? [...custom] : []
    if (custom?.length) this.selected = this.includeSnapshot(custom[0])
  }
  /** Retain the exact playlist revision even after its source was changed or removed. */
  includeSnapshot(hole: Hole) {
    const index = this.courses.findIndex((h) => h.id === hole.id && h.revision === hole.revision)
    if (index >= 0) return index
    this.personal.push(hole)
    return this.originals.length + this.personal.length - 1
  }
  get courses() {
    return [...this.originals, ...this.personal]
  }
  get hole() {
    return this.courses[this.selected]
  }
  get grand() {
    return this.tour && this.originals.length > tourPlaces.length
  }
  get expedition() {
    return this.tour && isExpedition(this.originals[0]?.id ?? '')
  }
  get first() {
    return !this.tour && this.mode === 'expedition' ? tourPlaces.length : 0
  }
  get selectable() {
    if (this.tour) return this.originals
    if (this.mode === 'one' || this.mode === 'custom') return this.courses
    if (this.mode === 'nine') return this.originals.slice(0, tourPlaces.length)
    return this.originals.slice(this.first)
  }
  wrap(index: number) {
    const n = this.selectable.length
    return n ? this.first + ((((index - this.first) % n) + n) % n) : 0
  }
  get sequence() {
    // A selected original is the first tee. Wrap within this route only.
    if (this.mode === 'custom') return this.queue
    if (this.mode === 'one') return [this.hole]
    const n = this.mode === 'three' ? 3 : this.selectable.length
    return Array.from({ length: n }, (_, i) => this.originals[this.wrap(this.selected + i)])
  }
  get par() {
    return this.sequence.reduce((s, h) => s + h.par, 0)
  }
  get valid() {
    return (
      this.players.length >= 1 &&
      this.players.length <= 8 &&
      this.players.some((p) => !p.cpu) &&
      this.sequence.length > 0 &&
      this.sequence.length <= 27 &&
      this.sequence.every(ready)
    )
  }
  addPlayer(label: string) {
    if (this.players.length >= 8) return
    let index = this.players.length
    const next = participant(index, label)
    while (this.players.some((p) => p.name === next.name)) next.name = label + ' ' + (++index + 1)
    // A seat removed from the middle can leave the next default style in use.
    // Keep all explicit choices, filling each unused palette slot independently.
    const taken = (color: string) => this.players.some((p) => p.color === color)
    const marked = (pattern: string) => this.players.some((p) => p.pattern === pattern)
    if (taken(next.color)) next.color = colors.find((v) => !taken(v)) ?? next.color
    if (marked(next.pattern)) next.pattern = patterns.find((v) => !marked(v)) ?? next.pattern
    this.players.push(next)
  }
  move(index: number, delta: number) {
    const to = index + delta
    if (to < 0 || to >= this.queue.length) return
    const [item] = this.queue.splice(index, 1)
    this.queue.splice(to, 0, item)
  }
}
