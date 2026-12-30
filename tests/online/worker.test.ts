import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validCode, type Command, type Update } from '../../src/online/protocol'

const endpoint = 'ws://127.0.0.1:8787/v1/play'
const ari = { name: 'Ari', avatar: 2 }
const tess = { name: 'Tess', avatar: 7 }

class Peer {
  ws = new WebSocket(endpoint)
  inbox: Update[] = []
  wake?: () => void
  token = ''
  async open(resume?: { token: string; code?: string }) {
    this.ws.onmessage = ({ data }) => {
      this.inbox.push(JSON.parse(data))
      this.wake?.()
    }
    await new Promise<void>((ok, fail) => {
      this.ws.onopen = () => ok()
      this.ws.onerror = () => fail(new Error('Start the local worker before running this test'))
    })
    this.send({ type: 'hello', ...resume })
    this.token = (await this.next('hello')).token
    return this
  }
  send(data: Command) {
    this.ws.send(JSON.stringify(data))
  }
  async next<T extends Update['type']>(
    type: T,
    where: (event: Extract<Update, { type: T }>) => boolean = () => true,
  ) {
    type Wanted = Extract<Update, { type: T }>
    const deadline = Date.now() + 10000
    for (;;) {
      const i = this.inbox.findIndex((event) => event.type === type && where(event as Wanted))
      if (i >= 0) return this.inbox.splice(i, 1)[0] as Wanted
      await new Promise<void>((resolve, reject) => {
        const id = setTimeout(
          () =>
            reject(
              new Error('Expected ' + type + ', received ' + this.inbox.map((event) => event.type)),
            ),
          deadline - Date.now(),
        )
        this.wake = () => {
          clearTimeout(id)
          resolve()
        }
      })
    }
  }
  close() {
    this.ws.close()
  }
}

test('live queue, authoritative strokes, recovery and release', async (t) => {
  const a = await new Peer().open(),
    b = await new Peer().open()
  t.after(() => {
    a.close()
    b.close()
  })
  a.send({ type: 'queue', profile: ari })
  await a.next('queued')
  await b.next('presence', (event) => event.waiting === 1)
  b.send({ type: 'queue', profile: tess })
  const one = (await a.next('table')).table,
    two = (await b.next('table')).table
  assert.equal(one.you, 0)
  assert.equal(two.you, 1)
  assert.equal(one.kind, 'random')
  assert.deepEqual(one.match, two.match)
  assert(!JSON.stringify(one).includes(b.token))
  assert(!JSON.stringify(two).includes(a.token))
  const match = one.match!.id
  const cmd = { type: 'shoot', match, serial: 0, shot: { yaw: 0, power: 0.19, tick: 24 } } as const
  a.send(cmd)
  assert.equal((await a.next('error')).reason, 'turn')
  for (const peer of [a, b]) peer.send({ type: 'ready', match })
  for (const peer of [a, b]) await peer.next('table', (e) => e.table.players.every((p) => p.ready))
  b.send(cmd)
  assert.equal((await b.next('error')).reason, 'turn')
  a.send(cmd)
  const first = await a.next('stroke')
  assert.deepEqual((await b.next('stroke')).table.match, first.table.match)
  assert.equal(first.table.match?.serial, 1)
  assert.equal(first.table.match?.turn, 1)
  a.send(cmd)
  assert.equal((await a.next('error')).reason, 'turn')
  b.close()
  await a.next('table', (e) => !e.table.players[1].connected)
  const again = await new Peer().open({ token: b.token, code: one.code })
  t.after(() => again.close())
  const resumed = (await again.next('table')).table
  assert.equal(resumed.you, 1)
  assert.deepEqual(resumed.match, first.table.match)
  await a.next('table', (e) => e.table.players.every((p) => p.connected))
  again.send({ ...cmd, serial: 1 })
  assert.equal((await a.next('stroke')).table.match?.serial, 2)
  again.send({ type: 'leave' })
  assert.equal((await a.next('closed')).reason, 'opponent')
})

test('a reconnect during pairing cannot match its own socket or miss the assigned room', async (t) => {
  const first = await new Peer().open()
  t.after(() => first.close())
  first.send({ type: 'queue', profile: ari })
  await first.next('queued')
  // The new network path is up before the old one has timed out.
  const back = await new Peer().open({ token: first.token })
  t.after(() => back.close())
  back.send({ type: 'queue', profile: ari })
  await back.next('queued')
  const guest = await new Peer().open()
  t.after(() => guest.close())
  guest.send({ type: 'queue', profile: tess })
  const { table } = await guest.next('table')
  assert.deepEqual(
    table.players.map((p) => p.name),
    ['Ari', 'Tess'],
  )
  // The assignment reached the guest, but its code never reached Ari.
  back.close()
  await guest.next('table', (e) => !e.table.players[0].connected)
  const resumed = await new Peer().open({ token: back.token })
  t.after(() => resumed.close())
  const active = (await resumed.next('table')).table
  assert.equal(active.match?.id, table.match?.id)
  assert.equal(active.you, 0)
  resumed.send({ type: 'leave' })
  await guest.next('closed')
  const next = await new Peer().open({ token: back.token })
  t.after(() => next.close())
  next.send({ type: 'queue', profile: ari })
  await next.next('queued')
  next.send({ type: 'leave' })
  await next.next('closed')
})

test('friends use a real code, host-only start and stable seats after a departure', async (t) => {
  const a = await new Peer().open(),
    b = await new Peer().open(),
    c = await new Peer().open()
  t.after(() => {
    a.close()
    b.close()
    c.close()
  })
  a.send({ type: 'create', hole: 'tylosand', profile: ari })
  const { code } = (await a.next('table')).table
  assert(validCode(code))
  a.send({ type: 'start' })
  assert.equal((await a.next('error')).reason, 'waiting')
  b.send({ type: 'join', code: '000000', profile: tess })
  assert.equal((await b.next('error')).reason, 'missing')
  b.send({ type: 'join', code, profile: tess })
  const joined = (await b.next('table')).table
  assert.equal(joined.players.length, 2)
  b.send({ type: 'start' })
  assert.equal((await b.next('error')).reason, 'host')
  c.send({ type: 'join', code, profile: { name: 'Kai', avatar: 0 } })
  await a.next('table', (e) => e.table.players.length === 3)
  a.send({ type: 'start' })
  const { table } = await c.next('table', (e) => !!e.table.match)
  assert.equal(table.hole, 'tylosand')
  assert.equal(table.you, 2)
  a.send({ type: 'leave' })
  const { table: after } = await b.next('table', (e) => e.table.players[0].left)
  assert.equal(after.you, 1)
  assert.equal(after.match?.turn, 1)
  b.send({ type: 'leave' })
  assert.equal((await c.next('closed')).reason, 'opponent')
  c.send({ type: 'join', code, profile: ari })
  assert.equal((await c.next('error')).reason, 'missing')
})

test('cancelling the queue removes presence and leaves the next player waiting', async (t) => {
  const a = await new Peer().open(),
    b = await new Peer().open()
  t.after(() => {
    a.close()
    b.close()
  })
  a.send({ type: 'queue', profile: ari })
  await a.next('queued')
  await b.next('presence', (event) => event.waiting === 1)
  b.inbox = []
  a.send({ type: 'leave' })
  await a.next('closed', (event) => event.reason === 'left')
  await b.next('presence', (event) => event.waiting === 0)
  b.send({ type: 'queue', profile: tess })
  await b.next('queued')
  b.send({ type: 'leave' })
  await b.next('closed')
})

test('eight seats, host transfer and a room that closes to late arrivals', async (t) => {
  const peers: Peer[] = []
  t.after(() => peers.forEach((p) => p.close()))
  for (let i = 0; i < 9; i++) peers.push(await new Peer().open())
  peers[0].send({ type: 'create', hole: 'aurora-pass', profile: ari })
  const { code } = (await peers[0].next('table')).table
  for (let i = 1; i < 8; i++) {
    peers[i].send({ type: 'join', code, profile: { name: 'P' + i, avatar: i } })
    const { table } = await peers[i].next('table')
    assert.equal(table.you, i)
  }
  peers[8].send({ type: 'join', code, profile: tess })
  assert.equal((await peers[8].next('error')).reason, 'full')
  peers[0].send({ type: 'leave' })
  await peers[1].next('table', (e) => e.table.you === 0 && e.table.players.length === 7)
  peers[1].send({ type: 'start' })
  await peers[7].next('table', (e) => !!e.table.match)
  peers[8].send({ type: 'join', code, profile: tess })
  assert.equal((await peers[8].next('error')).reason, 'started')
  for (const peer of peers.slice(1, 7)) peer.send({ type: 'leave' })
  assert.equal((await peers[7].next('closed')).reason, 'opponent')
})
