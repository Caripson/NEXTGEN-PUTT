import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FrameIntervals,
  AutoFrames,
  automaticDetail,
  rasterScale,
  Headroom,
  CriticalFrames,
  underPressure,
  type SceneSample,
} from '../src/render/intervals'

const sample: SceneSample = {
  place: 'krabi',
  phase: 'ready',
  quality: 'auto',
  detail: 'medium',
  viewportWidth: 390,
  viewportHeight: 844,
  width: 538,
  height: 1164,
  dpr: 3,
}

test('Frame-time reports bound memory and exclude paused intervals while retaining stalls', () => {
  const meter = new FrameIntervals(20)
  meter.observe(0, sample)
  assert.equal(meter.report(), undefined)
  for (let i = 1; i <= 29; i++) meter.observe(i * 16, sample)
  meter.interrupt()
  const shot: SceneSample = { ...sample, phase: 'moving', detail: 'low' }
  meter.observe(9000, shot)
  meter.observe(9058, shot)
  meter.observe(9075, shot)
  const report = meter.report()!
  assert.equal(report.n, 20)
  assert.equal(report.p95, 17)
  assert.equal(report.worst, 58)
  assert.equal(report.mean, (18 * 16 + 58 + 17) / 20)
  assert.equal(report.fps, 1000 / report.mean)
  assert.deepEqual(
    report.frames.map((f) => f.ms),
    [...Array(18).fill(16), 58, 17],
  )
  assert.deepEqual(report.frames.at(-1), { ...shot, ms: 17 })
  assert.equal(report.frames[17].detail, 'medium')
})

test('Auto preserves detail at steady 30 Hz and responds to unstable or slow frames', () => {
  assert.equal(underPressure(16.7, 0, 48), false)
  assert.equal(underPressure(33.33, 48, 48), false)
  assert.equal(underPressure(33.4, 46, 48), false)
  assert.equal(underPressure(39.2, 46, 48), true)
  assert.equal(underPressure(31.5, 16, 48), true)
  assert.equal(underPressure(68, 0, 48), true)
})

test('The emergency graphics downgrade needs five consecutive slow frames', () => {
  const load = new CriticalFrames()
  for (const dt of [0.2, 0.2, 1 / 30, 0.19, 1 / 16, 0.3, 1 / 60, 0.1, 0.2, 0.197, 0.14])
    assert.equal(load.observe(dt), false)
  assert.equal(load.observe(0.11), true)
  assert.equal(load.observe(0.16), true)
  assert.equal(load.observe(1 / 30), false)
  for (let i = 0; i < 5; i++) load.observe(0.14)
  load.reset()
  assert.equal(load.observe(0.14), false)
})

test('The three quality budgets remain distinct at Retina and 4K. A small screen keeps its pixel ratio', () => {
  for (const [w, h] of [
    [2560, 1440],
    [3840, 2160],
    [5120, 2880],
    [6016, 3384],
    [2880, 5120],
  ]) {
    const pixels = (level: 'low' | 'medium' | 'high') => {
      const scale = rasterScale(level, level === 'low' ? 0.83 : level === 'medium' ? 1.25 : 1.8, w, h)
      return Math.floor(w * scale) * Math.floor(h * scale)
    }
    assert(pixels('low') <= 1440000)
    assert(pixels('medium') <= 2670000)
    assert(pixels('high') <= 4300000)
    assert(pixels('medium') > 1.8 * pixels('low'))
    assert(pixels('high') > 1.56 * pixels('medium'))
  }
  for (const level of ['low', 'medium', 'high'] as const)
    assert.equal(rasterScale(level, 0.76, 390, 844), 0.76)
  assert.equal(rasterScale('high', 1.8, 390, 844), 1.8)
  assert.equal(automaticDetail(390, 844, 8), 'medium')
  assert.equal(automaticDetail(1440, 900, 4), 'medium')
  assert.equal(automaticDetail(1280, 720, 8), 'high')
})

test('Automatic detail recovers at a course boundary after sustained headroom', () => {
  const head = new Headroom()
  for (let n = 0; n < 600; n++) head.observe(33.3, 1 / 30)
  assert.equal(head.next('low', 'high'), 'low')
  for (let n = 0; n < 239; n++) head.observe(16.7, 1 / 60)
  assert.equal(head.next('low', 'high'), 'low')
  head.observe(17.5, 0.081)
  head.observe(16.7, 1 / 60)
  assert.equal(head.next('low', 'high'), 'low')
  for (let n = 0; n < 240; n++) head.observe(16.7, 1 / 60)
  assert.equal(head.next('low', 'high'), 'medium')
  assert.equal(head.next('medium', 'medium'), 'medium')
  assert.equal(head.next('medium', 'high'), 'high')
  head.reset()
  assert.equal(head.next('medium', 'high'), 'medium')
})

test('The optional render fraction preserves the selected detail on capped desktops and small portraits', () => {
  for (const [w, h] of [
    [320, 568],
    [1280, 720],
    [2560, 1440],
    [5120, 2880],
  ]) {
    for (const detail of ['low', 'medium', 'high'] as const) {
      for (const ratio of [0.76, 1, 1.25, 1.8]) {
        const full = rasterScale(detail, ratio, w, h)
        assert.equal(full, rasterScale(detail, ratio, w, h, '100'))
        for (const scale of ['85', '70', '60'] as const) {
          const reduced = rasterScale(detail, ratio, w, h, scale)
          assert(Math.abs(reduced / full - Number(scale) / 100) < 1e-10)
          assert(Math.floor(w * reduced) < Math.floor(w * full))
          assert(Math.floor(h * reduced) < Math.floor(h * full))
        }
      }
    }
  }
})

test('The automatic scale ignores a one-off stall and a stable 30 Hz clock. Sustained loads get different steps', () => {
  const changes = (n: number, ms: (i: number) => number) => {
    const monitor = new AutoFrames()
    const result = []
    for (let i = 0; i < n; i++) {
      const action = monitor.observe(ms(i) / 1000, false)
      if (action) result.push([i, action])
    }
    return result
  }
  assert.deepEqual(
    changes(144, (i) => (i % 48 === 47 ? 200 : 16.7)),
    [],
  )
  assert.deepEqual(
    changes(288, (i) => (i % 3 === 0 ? 34 : 33)),
    [],
  )
  assert.deepEqual(
    changes(144, (i) => (i % 48 === 0 ? 68 : 33.3)),
    [],
  )
  assert.deepEqual(
    changes(96, () => 25),
    [[95, 'trim']],
  )
  assert.deepEqual(
    changes(96, (i) => (i % 2 === 0 ? 16.67 : 33.33)),
    [[95, 'trim']],
  )
  assert.deepEqual(
    changes(48, () => 40),
    [[47, 'lower']],
  )
  assert.deepEqual(
    changes(96, () => 16.7),
    [[95, 'recover']],
  )
  assert.deepEqual(
    changes(6, () => 135),
    [[4, 'emergency']],
  )
})
test('During a charge, putt or celebration Auto waits, makes one change and forgets the old scene at load', () => {
  const monitor = new AutoFrames()
  for (let i = 0; i < 96; i++) assert.equal(monitor.observe(0.025, true), undefined)
  for (let i = 0; i < 48; i++) assert.equal(monitor.observe(0.049, true), undefined)
  assert.equal(monitor.observe(1 / 60, false), 'lower')
  assert.equal(monitor.observe(1 / 60, false), undefined)
  for (let i = 0; i < 5; i++) assert.equal(monitor.observe(0.14, true), undefined)
  for (let i = 0; i < 96; i++) assert.equal(monitor.observe(0.038, true), undefined)
  assert.equal(monitor.observe(1 / 60, false), 'emergency')
  for (let i = 0; i < 5; i++) assert.equal(monitor.observe(0.15, true), undefined)
  monitor.reset()
  assert.equal(monitor.observe(1 / 60, false), undefined)
  for (let i = 0; i < 120; i++) assert.equal(monitor.observe(1 / 60, true), undefined)
  assert.equal(monitor.observe(1 / 60, false), undefined)
})
