import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, R } from '../src/course/geometry'
import { point, tourPlaces } from '../src/course/model'
import { category, grid, probe, report, tally, type Cell } from '../src/editor/spread'
import { firstLie, studyShot } from '../src/editor/study'
import { HZ } from '../src/simulation/world'
import { original } from './helpers'
import fixture from './fixtures/tour.json'

test('All shot maps contain exactly 81 distinct legal commands and the exact anchor at both extremes', () => {
  for (const power of [0.01, 0.013, 0.087, 0.58, 0.943, 0.995, 1])
    for (const yaw of [-180, -179.93, 0, 179.75, 180])
      for (const tick of [0, 5, 120, 3590, 3600])
        for (const plane of ['direction', 'timing', 'steering'] as const)
          for (const scale of ['fine', 'regular', 'wide'] as const) {
            const shot = { power, yaw, tick }
            const { commands, anchor } = grid(shot, plane, scale)
            assert.deepEqual(commands[anchor], shot)
            assert.equal(commands.length, 81)
            assert.equal(new Set(commands.map((c) => [c.power, c.yaw, c.tick].join(','))).size, 81)
            assert(
              commands.every(
                (c) =>
                  c.power >= 0.01 &&
                  c.power <= 1 &&
                  c.yaw >= -180 &&
                  c.yaw <= 180 &&
                  c.tick >= 0 &&
                  c.tick <= 30 * HZ &&
                  Number.isInteger(c.tick),
              ),
            )
          }
})
test('Around each tour shot and after penalties, map samples equal complete lab recordings', () => {
  for (const route of fixture.routes.slice(0, 9)) {
    const c = compile(original(tourPlaces[route.index]))
    const input = { lie: firstLie(c), seed: fixture.seed, shot: route.shots[0] }
    if (route.index === 8) {
      const water = studyShot(c, { ...input, shot: { yaw: 0, power: 0.6, tick: 120 } })
      assert.equal(water.next.strokes, 2)
      input.lie = water.next
    }
    const before = structuredClone(input)
    const m = grid(input.shot, route.index === 3 ? 'timing' : 'direction', 'regular')
    for (const i of [m.anchor, 0, 52, 80]) {
      const cell = probe(c, input, m.commands[i])
      const run = studyShot(c, { ...input, shot: m.commands[i] })
      const { x, y, z } = run.track.line.at(-1)!
      assert.deepEqual(cell, {
        outcome: run.track.outcome,
        end: { x, y, z },
        remaining: run.track.remaining,
        banks: run.track.banks,
      })
    }
    assert.deepEqual(input, before)
  }
})
test('Zones distinguish overpasses. Count all water shots and technical resets, never counting either as a hit', () => {
  const area = { centre: point(1, 1.81, 3), radius: 1 }
  const ball: Cell = { outcome: 'stopped', banks: 1, end: point(1, 1.81 + R, 3), remaining: 0.85 }
  const low = { ...ball, end: point(1, R, 3) }
  const close = { ...ball, end: point(1.7, 1.967 + R, 4.1) }
  const samples: Cell[] = [
    ball,
    low,
    close,
    { ...ball, outcome: 'water' },
    { ...ball, outcome: 'fault' },
  ]
  assert.equal(category(low), 'near')
  assert.deepEqual(tally(samples, area), { hit: 1, near: 1, safe: 1, water: 1, fault: 1 })
})
test('A complete export reproduces the selected Tylösand shot and excludes arbitrary text', () => {
  const c = compile(original('tylosand'))
  c.hole.name = '=2+2'
  const shot = { yaw: 0, power: 0.64, tick: 120 }
  const batch = {
    lie: firstLie(c),
    seed: 2026,
    shot,
    commands: grid(shot, 'direction', 'regular').commands,
  }
  const values = batch.commands.map((s) => probe(c, batch, s))
  assert.deepEqual(tally(values), { hit: 18, near: 28, safe: 35, water: 0, fault: 0 })
  const csv = report(batch, values)
  assert(!csv.includes(c.hole.name))
  const rows = csv.trim().split('\r\n')
  assert.equal(rows.length, 82)
  assert(rows.every((row) => row.split(',').length === 20))
  assert.deepEqual(rows[41].split(',').slice(5, 10), ['0', '0.64', '120', '1', 'sunk'])
})

import { SpreadRun } from '../src/editor/spreadRun'
import type { Progress } from '../src/editor/spread'

test('An interrupted map finishes missing rows on the page. A late reply cannot touch a new draw', (t) => {
  class Stub {
    static instance: Stub
    constructor() {
      Stub.instance = this
    }
    onmessage!: (e: { data: Progress }) => void
    terminate() {
      this.closed = true
    }
    postMessage() {
      this.posted = true
    }
    posted = false
    closed = false
  }
  let serial = 0,
    frames = 0
  const queue = new Map<number, () => void>()
  const request = (fn: () => void) => {
    queue.set(++serial, fn)
    return serial
  }
  const cancel = (handle: number) => queue.delete(handle)
  const execute = () => {
    for (const [id, fn] of [...queue]) {
      cancel(id)
      fn()
    }
  }
  const clock = { setTimeout: request }
  for (const [key, value] of Object.entries({
    Worker: Stub,
    self: clock,
    clearTimeout: cancel,
    requestAnimationFrame: request,
    cancelAnimationFrame: cancel,
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const c = compile(original('tylosand'))
  const query = { lie: firstLie(c), seed: 2026, shot: { yaw: 0, power: 0.64, tick: 120 } }
  const run = () => new SpreadRun(c, query, 'direction', 'regular', () => frames++)
  const first = run()
  first.run()
  assert(Stub.instance.posted)
  const send = Stub.instance.onmessage
  const values = first.grid.commands.slice(0, 9).map((shot) => probe(c, query, shot))
  send({ data: { row: 0, values } })
  assert.equal(first.values.length, 9)
  execute()
  assert(Stub.instance.closed)
  send({ data: { row: 1, values } })
  assert.equal(first.values.length, 9)
  for (let i = 0; i < 82 && queue.size; i++) execute()
  assert(first.complete && !first.failed)
  assert.deepEqual(tally(first.values), { hit: 18, near: 28, safe: 35, water: 0, fault: 0 })
  first.dispose()
  const old = frames,
    second = run()
  second.run()
  const pending = Stub.instance.onmessage
  execute()
  assert(Stub.instance.closed)
  second.dispose()
  assert.equal(queue.size, 0)
  pending({ data: { row: 0, values } })
  assert.equal(frames, old)
  assert.equal(second.values.length, 0)
})
