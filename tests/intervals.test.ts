import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FrameIntervals,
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
