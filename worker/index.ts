import { DurableObject } from 'cloudflare:workers'
import { tourPlaces } from '../src/course/model'
import {
  alphabet,
  codeLength,
  readProfile,
  seatsPerRoom,
  validCode,
  validCourse,
  type Command,
  type Exit,
  type Failure,
  type Profile,
  type Update,
} from '../src/online/protocol'
import { itinerary, validLength } from '../src/online/series'
import { begin, play, resetConsent, respond, table, withdraw, type Room } from './round'

interface Env {
  CLUB: DurableObjectNamespace<Clubhouse>
  SITE_ORIGIN: string
}

export default {
  fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    if (url.pathname === '/health' && request.method === 'GET')
      return Response.json(
        { service: 'nextgen-putt', protocol: 1 },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    if (url.pathname !== '/v1/play') return new Response('Not found', { status: 404 })
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('WebSocket required', { status: 426 })
    const origin = request.headers.get('Origin')
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    if (
      origin !== env.SITE_ORIGIN &&
      !(local && (!origin || /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(origin)))
    )
      return new Response('Origin not allowed', { status: 403 })
    // All players share one queue. Room membership and turns are changed
    // synchronously in a single object, so simultaneous joins cannot race.
    return env.CLUB.getByName('tour-v1').fetch(request)
  },
} satisfies ExportedHandler<Env>

interface Session {
  token: string
  joined: boolean
  seen: number
  window: number
  count: number
  code?: string
  queue?: Profile
  rounds?: boolean
}
const roomKey = (code: string) => 'room:' + code
const seatKey = (token: string) => 'seat:' + token
const retryWindow = 45000
const heartbeatLimit = 75000
const sweepInterval = 15000
const maxSockets = 256
const idleLimit = 15 * 60 * 1000
const finalLimit = 3 * 60 * 1000
const randomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(codeLength)),
    (n) => alphabet[n % alphabet.length],
  ).join('')

export class Clubhouse extends DurableObject<Env> {
  private sessions = new Map<WebSocket, Session>()
  private get kv() {
    return this.ctx.storage.kv
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    for (const ws of ctx.getWebSockets()) {
      const session = ws.deserializeAttachment() as Session | null
      if (session) this.sessions.set(ws, session)
    }
  }

  async fetch() {
    if (this.sessions.size >= maxSockets) return new Response('Busy', { status: 503 })
    const pair = new WebSocketPair()
    const ws = pair[1]
    this.ctx.acceptWebSocket(ws)
    const now = Date.now()
    const session = { token: crypto.randomUUID(), joined: false, seen: now, window: now, count: 0 }
    this.sessions.set(ws, session)
    ws.serializeAttachment(session)
    if ((await this.ctx.storage.getAlarm()) === null)
      await this.ctx.storage.setAlarm(now + sweepInterval)
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  private send(ws: WebSocket, value: Update) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(value))
  }
  private presence() {
    const people = [...this.sessions.values()].filter((s) => s.joined)
    const waiting = people.filter((s) => s.queue).length
    for (const [ws, s] of this.sessions)
      if (s.joined && !s.code) this.send(ws, { type: 'presence', online: people.length, waiting })
  }
  private assign(s: Session, code: string) {
    // A disconnect can fall between pairing and delivery of the first
    // table. The client then has its session token, but no room code yet.
    delete s.queue
    s.code = code
    this.kv.put(seatKey(s.token), code)
  }
  private save(room: Room, shot?: Extract<Update, { type: 'stroke' }>['shot']) {
    this.kv.put(roomKey(room.code), room)
    for (const [ws, s] of this.sessions) {
      if (s.code !== room.code) continue
      const you = room.members.findIndex((p) => !p.left && p.token === s.token)
      if (you === -1) continue
      const view = table(room, you)
      this.send(ws, shot ? { type: 'stroke', table: view, shot } : { type: 'table', table: view })
    }
  }
  private closeRoom(room: Room, reason: Exit) {
    this.kv.delete(roomKey(room.code))
    for (const p of room.members) if (!p.left) this.kv.delete(seatKey(p.token))
    for (const [ws, s] of this.sessions) {
      if (s.code !== room.code) continue
      delete s.code
      ws.serializeAttachment(s)
      this.send(ws, { type: 'closed', reason })
    }
    this.presence()
  }
  private leaveRoom(room: Room, index: number) {
    this.kv.delete(seatKey(room.members[index].token))
    const playing = room.match?.stage === 'ready' || room.series?.next !== undefined
    withdraw(room, index)
    const remaining = room.members.filter((p) => !p.left).length
    if (!remaining || (remaining === 1 && playing)) this.closeRoom(room, 'opponent')
    else this.save(room)
  }
  private disconnect(ws: WebSocket) {
    const s = this.sessions.get(ws)
    if (!s) return
    this.sessions.delete(ws)
    if (s.code) {
      const room = this.kv.get<Room>(roomKey(s.code))
      const member = room?.members.find((p) => p.token === s.token && !p.left)
      if (room && member) {
        member.away = Date.now()
        resetConsent(room, member)
        this.save(room)
      }
    }
    if (s.joined) this.presence()
  }
  webSocketClose(ws: WebSocket) {
    this.disconnect(ws)
    if (ws.readyState === WebSocket.CLOSING) ws.close(1000)
  }
  webSocketError(ws: WebSocket) {
    this.disconnect(ws)
  }

  async alarm() {
    const now = Date.now()
    for (const [ws, s] of this.sessions) {
      if (now - s.seen > (s.joined ? heartbeatLimit : 12000)) {
        this.disconnect(ws)
        ws.close(4000, 'Idle')
      }
    }
    for (const [, room] of this.kv.list<Room>({ prefix: 'room:' })) {
      const finished = room.match?.stage === 'final' && !room.series?.next
      if (now - room.updated > (finished ? finalLimit : idleLimit)) {
        this.closeRoom(room, 'expired')
        continue
      }
      for (let i = room.members.length - 1; i >= 0; i--) {
        const p = room.members[i]
        if (p.away && !p.left && now - p.away > retryWindow) {
          this.leaveRoom(room, i)
          if (!this.kv.get(roomKey(room.code))) break
        }
      }
    }
    if (
      this.sessions.size ||
      !this.kv.list({ prefix: 'room:', limit: 1 })[Symbol.iterator]().next().done
    )
      await this.ctx.storage.setAlarm(now + sweepInterval)
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const s = this.sessions.get(ws)
    if (!s) return
    const now = Date.now()
    if (now - s.window >= 2000) {
      s.window = now
      s.count = 0
    }
    if (typeof message !== 'string' || message.length > 1024 || ++s.count > 16) {
      this.disconnect(ws)
      ws.close(1008, 'Invalid request')
      return
    }
    const fail = (reason: Failure) => this.send(ws, { type: 'error', reason })
    let cmd: Command
    try {
      cmd = JSON.parse(message)
    } catch {
      return fail('invalid')
    }
    if (!cmd || typeof cmd !== 'object') return fail('invalid')
    s.seen = now
    try {
      if (!s.joined) {
        if (cmd.type !== 'hello') return fail('invalid')
        s.joined = true
        s.rounds = cmd.rounds === true
        const token = typeof cmd.token === 'string' && cmd.token.length === 36 ? cmd.token : undefined
        const code = cmd.code ?? (token && this.kv.get<string>(seatKey(token)))
        const saved = token && validCode(code) ? this.kv.get<Room>(roomKey(code)) : undefined
        const member = saved?.members.find((p) => !p.left && p.token === token)
        // A live but unreachable old connection must never be its own
        // opponent when the new socket queues again.
        if (token) {
          for (const [previous, other] of this.sessions) {
            if (previous === ws || other.token !== token || (other.code && !member)) continue
            this.sessions.delete(previous)
            previous.close(4001, 'Reconnected')
          }
        }
        if (saved && member && (!member.away || now - member.away <= retryWindow)) {
          delete member.away
          resetConsent(saved, member)
          member.rounds = s.rounds
          s.token = member.token
          s.code = saved.code
          this.send(ws, { type: 'hello', token: s.token, resumed: true })
          this.save(saved)
        } else {
          this.send(ws, { type: 'hello', token: s.token })
          if (cmd.code) this.send(ws, { type: 'closed', reason: 'notFound' })
        }
        this.presence()
        return
      }
      if (cmd.type === 'ping') return this.send(ws, { type: 'pong' })
      const room = s.code ? this.kv.get<Room>(roomKey(s.code)) : undefined
      if (cmd.type === 'leave') {
        delete s.queue
        delete s.code
        const index = room?.members.findIndex((p) => p.token === s.token && !p.left) ?? -1
        if (room && index >= 0) this.leaveRoom(room, index)
        this.send(ws, { type: 'closed', reason: 'left' })
        this.presence()
        return
      }
      if (room) {
        const index = room.members.findIndex((p) => p.token === s.token && !p.left)
        if (index === -1) return fail('missing')
        if (cmd.type === 'start') {
          if (room.match || index !== 0 || room.kind !== 'private') return fail('host')
          if (room.members.length < 2 || room.members.some((p) => p.away)) return fail('waiting')
          begin(
            room,
            room.members.every((p) => p.rounds),
          )
        } else if (cmd.type === 'ready' && room.match && cmd.match === room.match.id) {
          if (room.members[index].ready) return
          room.members[index].ready = true
        } else if (cmd.type === 'shoot') {
          const shot = play(room, s.token, cmd.match, cmd.serial, cmd.shot)
          if (!shot) return fail('turn')
          room.updated = now
          this.save(room, shot)
          return
        } else if (cmd.type === 'next' || cmd.type === 'rematch' || cmd.type === 'react') {
          if (!respond(room, index, cmd)) return fail('invalid')
        } else return fail('invalid')
        room.updated = now
        this.save(room)
        return
      }
      if (s.queue || (cmd.type !== 'join' && cmd.type !== 'create' && cmd.type !== 'queue'))
        return fail('invalid')
      const profile = readProfile(cmd.profile)
      if (!profile) return fail('profile')
      const member = { ...profile, token: s.token, ready: false, rounds: s.rounds }
      if (cmd.type === 'join') {
        const found = validCode(cmd.code) && this.kv.get<Room>(roomKey(cmd.code))
        if (!found || found.kind !== 'private') return fail('missing')
        if (found.match) return fail('started')
        if (found.length && found.length > 1 && !s.rounds) return fail('invalid')
        if (found.members.length >= seatsPerRoom) return fail('full')
        found.members.push(member)
        found.updated = now
        this.assign(s, found.code)
        this.save(found)
      } else {
        const isRandom = cmd.type === 'queue'
        if (cmd.type === 'create') {
          if (!validCourse(cmd.hole)) return fail('invalid')
          if (cmd.length !== undefined && (!validLength(cmd.length) || (!s.rounds && cmd.length > 1)))
            return fail('invalid')
        }
        const other = isRandom
          ? [...this.sessions].find(
              ([peer, p]) =>
                peer.readyState === WebSocket.OPEN && p.queue && now - p.seen <= heartbeatLimit,
            )
          : undefined
        if (isRandom && !other) {
          s.queue = profile
          this.send(ws, { type: 'queued' })
          this.presence()
          return
        }
        let code = randomCode()
        while (this.kv.get(roomKey(code))) code = randomCode()
        const length = cmd.type === 'create' ? (cmd.length ?? 1) : 1
        const created: Room = {
          code,
          kind: isRandom ? 'random' : 'private',
          length,
          hole:
            cmd.type === 'queue'
              ? tourPlaces[Math.floor(Math.random() * tourPlaces.length)]
              : length === 1
                ? cmd.hole
                : itinerary(length)[0],
          members: [member],
          updated: now,
        }
        if (other) {
          const [peer, waiting] = other
          created.members.unshift({ ...waiting.queue!, token: waiting.token, ready: false })
          // A tab opened before this feature cannot acknowledge a new tee.
          begin(created, !!s.rounds && !!waiting.rounds)
          this.assign(waiting, code)
          peer.serializeAttachment(waiting)
        }
        this.assign(s, code)
        this.save(created)
      }
      this.presence()
    } finally {
      ws.serializeAttachment(s)
    }
  }
}
