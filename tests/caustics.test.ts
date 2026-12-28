import assert from 'node:assert/strict'
import { test } from 'node:test'
import { focusRays, SeaLight } from '../src/render/surfaces/caustics'

test('A level or uniformly tilted interface concentrates no light, even across a tile border', () => {
  for (const n of [8, 64]) {
    for (const v of [0, 128, 255]) {
      const energy = focusRays(new Uint8Array(4 * n * n).fill(v), n)
      assert.ok(energy.every((x) => Math.abs(x - 1) < 1e-5))
    }
  }
  assert.throws(() => focusRays([], 7))
})
test('Two actual wave fields conserve incoming flux and give separate light caustics', () => {
  const m = new SeaLight()
  const { data, width } = m.waves.image
  const rays = focusRays(data, width)
  let diff = 0
  for (const field of [0, 1]) {
    let energy = 0,
      peak = 0,
      bright = 0
    for (let j = field; j < rays.length; j += 2) {
      energy += rays[j]
      peak = Math.max(peak, rays[j])
      if (rays[j] > 2.5) bright++
      diff += Math.abs(rays[j] - rays[j ^ 1])
    }
    const pixels = width * width
    assert.ok(Math.abs(energy / pixels - 1) < 1e-6)
    assert.ok(peak > 4)
    assert.ok(bright > pixels * 0.01 && bright < pixels * 0.18)
  }
  assert.ok(diff / rays.length > 0.22)
  const tex = m.sunlight()
  assert.equal(tex.image.data.byteLength, 256 * 256 * 2)
  assert.equal(tex, m.sunlight())
  let disposed = 0
  tex.addEventListener('dispose', () => disposed++)
  m.dispose()
  assert.equal(disposed, 1)
})
