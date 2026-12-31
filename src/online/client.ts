import {
  allReady,
  cleanCode,
  readProfile,
  validCode,
  type Command,
  type Exit,
  type Failure,
  type Profile,
  type Table,
  type Update,
} from './protocol'
import type { OriginalId } from '../course/model'
import { colors } from '../rules/styles'
import type { MatchLength, ResultAction } from './series'

async function address() {
  // A local preview and dev server use the same local Wrangler instance.
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
    return 'ws://127.0.0.1:8787/v1/play'
  const response = await fetch(import.meta.env.BASE_URL + 'online.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  })
  if (!response.ok) throw Error('Missing multiplayer configuration')
  const { origin } = await response.json()
  const url = new URL(origin)
  if (url.protocol !== 'https:' || url.origin !== origin)
    throw Error('Invalid multiplayer configuration')
  return 'wss://' + url.host + '/v1/play'
}
export function invite(code: string) {
  const url = new URL(import.meta.env.BASE_URL + 'play/', location.origin)
  url.searchParams.set('room', code)
  return url.href
}

/** Reserve all requested colours before assigning any spare ones. Use the same
 * order after reconnects, changes of host and rematches. Only the two players
 * sharing a colour need to swap it in the local view. Never edit a profile. */
export function ballColors(players: readonly Profile[], you: number): string[] {
  const requested = players.map((p) => p.color ?? colors[0])
  if (new Set(requested).size === players.length) return requested
  const spare = colors.filter((color) => !requested.includes(color))
  const order = players
    .map((_, i) => i)
    .sort((a, b) => {
      const first = players[a],
        second = players[b]
      return (
        first.avatar - second.avatar ||
        (first.name < second.name ? -1 : first.name > second.name ? 1 : 0)
      )
    })
  const owner = new Map<string, number>()
  const shown = [...requested]
  for (const seat of order) {
    const color = requested[seat]
    if (owner.has(color)) shown[seat] = spare.shift()!
    else owner.set(color, seat)
  }
  const mine = requested[you]
  shown[owner.get(mine)!] = shown[you]
  shown[you] = mine
  return shown
}

function distinguishPlayers(table: Table): Table {
  // When names repeat, number the whole room. Otherwise someone named
  // "1 · Maja" could still be confused with the first of two Majas.
  const keys = table.players.map(({ name }) => name.normalize('NFKC').toLowerCase())
  const numberSeats = new Set(keys).size !== keys.length
  const palette = ballColors(table.players, table.you)
  const players = table.players.map((member, seat) => ({
    ...member,
    name: numberSeats ? seat + 1 + ' · ' + member.name : member.name,
    color: palette[seat],
  }))
  return { ...table, players }
}
type Status = 'connecting' | 'connected' | 'reconnecting' | 'offline'
type Notice = Exclude<Exit, 'left'> | Failure | 'load' | 'stopped'

/** One live socket per visit to Online. The bearer token never enters a URL,
 * shared storage, lobby update, scorecard, QR code or local replay. */
export class Online {
  status: Status = 'connecting'
  notice?: Notice
  // Two submissions can fail with the same notice. Refocus the field on
  // each attempt, without moving focus for unrelated presence updates.
  invalidProfileAttempts = 0
  code = ''
  hole: OriginalId = 'tylosand'
  length: MatchLength = 1
  reactions = true
  online = 0
  waiting = 0
  pending = false
  queued = false
  table?: Table
  shots: Extract<Update, { type: 'stroke' }>[] = []
  private ws?: Worker
  private token?: string
  private retry?: number
  private failures = 0
  private stopped = false
  private exitNotice?: Notice
  private reply?: ResultAction
  private generation = 0
  constructor(
    readonly profile: Profile,
    code: string,
    private notify: (event?: Update) => void,
  ) {
    this.code = cleanCode(code).slice(0, 12)
    if (code && !validCode(this.code)) this.notice = 'missing'
  }
  get active() {
    return this.status === 'connected'
  }
  get canPlay() {
    const t = this.table
    return (
      this.active &&
      !this.pending &&
      !this.shots.length &&
      t?.match?.stage === 'ready' &&
      t.match.turn === t.you &&
      allReady(t.players)
    )
  }
  private clear() {
    clearTimeout(this.retry)
    this.generation++
    const ws = this.ws
    this.ws = undefined
    ws?.postMessage({ type: 'dispose' })
  }
  async connect() {
    this.clear()
    if (this.stopped) return
    const generation = this.generation
    this.status = this.token ? 'reconnecting' : 'connecting'
    this.notify()
    try {
      const url = await address()
      if (this.generation !== generation) return
      const ws = (this.ws = new Worker(new URL('./socket.ts', import.meta.url), { type: 'module' }))
      ws.onmessage = ({ data }: MessageEvent<Update | 'disconnected'>) => {
        if (this.ws !== ws) return
        if (data === 'disconnected') this.lost()
        else this.receive(data)
      }
      ws.onerror = () => {
        if (this.ws === ws) this.lost()
      }
      ws.postMessage({
        type: 'open',
        url,
        hello: { type: 'hello', token: this.token, code: this.table?.code, rounds: true },
      })
    } catch {
      if (generation === this.generation) this.lost()
    }
  }
  private lost() {
    this.clear()
    this.reply = undefined
    this.pending = false
    if (this.stopped) return
    if (this.token && this.failures < 7) {
      this.status = 'reconnecting'
      const backoff = Math.min(7000, 500 * 2 ** this.failures++) + Math.random() * 350
      this.retry = window.setTimeout(() => void this.connect(), backoff)
    } else this.status = 'offline'
    this.notify()
  }
  private receive(event: Update) {
    switch (event.type) {
      case 'hello':
        this.failures = 0
        this.status = 'connected'
        this.token = event.token
        if (this.queued && !this.table && !event.resumed)
          this.request({ type: 'queue', profile: this.profile })
        break
      case 'pong':
        return
      case 'presence':
        this.online = event.online
        this.waiting = event.waiting
        break
      case 'queued':
        this.queued = true
        this.pending = false
        break
      case 'stroke':
      case 'table': {
        // An opponent's reaction can arrive before our own response.
        // Don't enable replay or send the same reply twice in that gap.
        const { table } = event
        const mine = table.series?.replies[table.you]
        if (
          this.reply &&
          (this.reply.match !== table.match?.id ||
            (this.reply.type === 'next' && mine?.next) ||
            (this.reply.type === 'react' && mine?.reaction) ||
            (this.reply.type === 'rematch' && mine?.length === this.reply.length))
        )
          this.reply = undefined
        this.pending = !!this.reply
        this.queued = false
        this.notice = undefined
        if (this.table?.match?.id !== event.table.match?.id) this.shots = []
        this.table = distinguishPlayers(event.table)
        if (event.type === 'stroke') this.shots.push(event)
        break
      }
      case 'closed':
        this.reset()
        this.notice = event.reason === 'left' ? this.exitNotice : event.reason
        this.exitNotice = undefined
        break
      case 'error':
        this.reply = undefined
        this.pending = false
        this.notice = event.reason
        break
    }
    this.notify(event)
  }
  private reset() {
    this.reply = undefined
    this.queued = this.pending = false
    this.shots = []
    this.table = undefined
    this.code = ''
  }
  private send(cmd: Command) {
    if (!this.ws) return false
    this.ws.postMessage(cmd)
    return true
  }
  request(cmd: Command) {
    if (!this.active || this.pending) return
    this.notice = undefined
    if ('profile' in cmd) {
      const p = readProfile(cmd.profile)
      if (!p) {
        this.notice = 'profile'
        this.invalidProfileAttempts++
        this.notify()
        return
      }
      Object.assign(this.profile, p)
    }
    if (this.send(cmd)) {
      if (cmd.type === 'next' || cmd.type === 'react' || cmd.type === 'rematch') this.reply = cmd
      this.pending = true
    } else this.lost()
    this.notify()
  }
  leave(notice?: Notice) {
    this.exitNotice = this.notice = notice
    if (this.active && this.send({ type: 'leave' })) {
      this.pending = true
      this.notify()
      return
    }
    this.reset()
    this.token = undefined
    this.exitNotice = undefined
    this.notify({ type: 'closed', reason: 'left' })
    void this.connect()
  }
  ready(id: string) {
    this.send({ type: 'ready', match: id })
  }
  dispose() {
    this.stopped = true
    if (this.table || this.queued || this.pending) this.send({ type: 'leave' })
    this.clear()
  }
}
