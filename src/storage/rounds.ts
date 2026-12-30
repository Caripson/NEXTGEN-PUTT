import { levels, seedFor, type Round } from '../rules/match'
import type { Ball } from '../simulation/physics'
import type { Hole } from '../course/model'
import type { Database } from './database'
import { readCourse } from '../course/format'
import { envelope } from '../course/model'

interface Journal {
  id: string
  when: number
  round?: Round
  regulation?: Round
}
interface Last {
  id: 'last'
  hole: Hole
}
const prefix = 'ngputt.match.v1.'
function validHole(hole: Hole) {
  try {
    readCourse(JSON.stringify(envelope([hole])))
    return true
  } catch {
    return false
  }
}
const nonnegative = (n: number) => Number.isSafeInteger(n) && n >= 0
const validPose = (b: Ball) =>
  b &&
  Number.isFinite(b.x) &&
  Number.isFinite(b.y) &&
  Number.isFinite(b.z) &&
  Array.isArray(b.q) &&
  b.q.length === 4 &&
  b.q.every(Number.isFinite) &&
  Math.abs(Math.hypot(...b.q) - 1) < 0.01

/** Validate both durable copies independently. An interrupted or malformed
 * local write must not mask a recoverable IndexedDB snapshot. */
export function validateSave(value: unknown, completed = false): value is Round {
  const r = value as Round | undefined
  if (
    !r ||
    !Array.isArray(r.holes) ||
    !Array.isArray(r.players) ||
    !Array.isArray(r.seats) ||
    !Array.isArray(r.scores) ||
    !Array.isArray(r.order)
  )
    return false
  if (
    typeof r.id !== 'string' ||
    !r.id ||
    !nonnegative(r.turn) ||
    !r.players[r.turn] ||
    !nonnegative(r.index) ||
    !r.holes[r.index]
  )
    return false
  if (!['quick', 'tour', 'local', 'playoff'].includes(r.mode)) return false
  if (
    completed
      ? r.stage !== 'final' || r.mode === 'playoff'
      : !['ready', 'moving', 'score', 'handoff'].includes(r.stage)
  )
    return false
  if (
    !nonnegative(r.seed) ||
    !nonnegative(r.tick) ||
    !nonnegative(r.serial) ||
    !Number.isFinite(r.seconds) ||
    r.seconds < 0
  )
    return false
  const n = r.players.length
  if (
    n > 8 ||
    r.holes.length > 27 ||
    r.scores.length !== n ||
    r.seats.length !== n ||
    r.order.length !== n
  )
    return false
  if (
    !r.players.every(
      (p) =>
        p &&
        typeof p.name === 'string' &&
        typeof p.pattern === 'string' &&
        typeof p.color === 'string' &&
        (!p.cpu || levels.includes(p.cpu)),
    )
  )
    return false
  if (r.mode !== 'playoff' && !r.players.some((p) => !p.cpu)) return false
  if (new Set(r.order).size !== n || r.order.some((i) => !nonnegative(i) || !r.players[i])) return false
  const holeDone = r.stage === 'score' || r.stage === 'final'
  if (holeDone !== r.seats.every((s) => s?.done === true) || (!holeDone && r.seats[r.turn]?.done))
    return false
  if (holeDone && (r.stage === 'final') !== (r.index === r.holes.length - 1)) return false
  if (
    !r.scores.every(
      (row) =>
        Array.isArray(row) &&
        row.length === r.index + Number(holeDone) &&
        row.every((v) => Number.isInteger(v?.strokes) && v.strokes >= 1 && v.strokes <= 8),
    )
  )
    return false
  if (
    !r.seats.every(
      (s) =>
        s &&
        validPose(s.ball) &&
        nonnegative(s.strokes) &&
        s.strokes <= 8 &&
        typeof s.done === 'boolean',
    )
  )
    return false
  if ((r.stage === 'moving') !== !!r.pending) return false
  if (r.pending) {
    const p = r.pending
    if (
      p.serial !== r.serial ||
      p.seed !== seedFor(r) ||
      !validPose(p.from) ||
      !p.shot ||
      !Number.isFinite(p.seconds) ||
      p.seconds < 0
    )
      return false
    if (
      !nonnegative(p.shot.tick) ||
      !Number.isFinite(p.shot.yaw) ||
      !Number.isFinite(p.shot.power) ||
      p.shot.power <= 0 ||
      p.shot.power > 1
    )
      return false
  }
  return r.holes.every(validHole)
}
export class RoundStore {
  private slots = new Map<string, Journal>()
  last?: Hole
  constructor(
    private db: Database,
    private onFailure: () => void,
    private history: () => boolean = () => true,
  ) {}
  private get latest() {
    return [...this.slots.values()].filter((e) => e.round).sort((a, b) => b.when - a.when)[0]
  }
  hasRound(slot: 'quick' | 'group') {
    return !!this.slots.get(slot)?.round
  }
  get saved() {
    return this.latest?.round
  }
  get regulation() {
    return this.latest?.regulation
  }
  async open() {
    for (const id of ['quick', 'group']) {
      const db = await this.db.get<Journal>('matches', id)
      let local: Journal | undefined
      try {
        const text = localStorage.getItem(prefix + id)
        if (text) local = JSON.parse(text)
      } catch {
        this.onFailure()
      }
      const candidates = [local, db]
        .filter((j): j is Journal => !!j && j.id === id && Number.isFinite(j.when))
        .sort((a, b) => b.when - a.when)
      for (const journal of candidates) {
        // A tombstone is deliberate. Do not revive a finished match.
        if (this.slots.has(id) || journal.round === undefined) break
        if (!validateSave(journal.round)) {
          this.onFailure()
          continue
        }
        if (journal.round.mode !== 'playoff' || !validateSave(journal.regulation, true))
          delete journal.regulation
        this.slots.set(id, journal)
        break
      }
    }
    await this.restoreLast()
  }
  async restoreLast() {
    if (!this.history()) return
    const last = await this.db.get<Last>('matches', 'last')
    if (this.history() && last && !this.last && validHole(last.hole)) this.last = last.hole
  }
  remember(hole: Hole) {
    this.last = structuredClone(hole)
    if (this.history()) void this.db.put<Last>('matches', { id: 'last', hole })
  }
  save(r: Round, regulation?: Round) {
    if (r.mode === 'test' || r.mode === 'challenge' || r.mode === 'online' || r.mode === 'training')
      return
    const id = r.mode === 'quick' ? 'quick' : 'group'
    const entry: Journal = {
      id,
      when: Date.now(),
      round: r.stage === 'final' ? undefined : structuredClone(r),
    }
    if (entry.round && r.mode === 'playoff' && regulation)
      entry.regulation = structuredClone(regulation)
    this.slots.set(id, entry)
    // The synchronous journal survives a reload between pointerup and IDB commit.
    try {
      localStorage.setItem(prefix + id, JSON.stringify(entry))
    } catch {
      this.onFailure()
    }
    void this.db.put('matches', entry)
  }
}
