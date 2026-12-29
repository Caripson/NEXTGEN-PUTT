import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, WATER } from '../src/course/geometry'
import { defaults, part, point } from '../src/course/model'
import { template } from '../src/editor/templates'
import {
  ParticleRuntime,
  singleDevice,
  avoidDualDevice,
  capacity,
  stride,
  particleSeeds,
  type AirFrame,
  type Stream,
} from '../src/render/particles/runtime'
import { rainCover, openSea, weatherUniforms } from '../src/render/particles/cover'
import { localWeather, weatherFor } from '../src/course/weather'
import { WeatherField } from '../src/render/weather'
import { windAt } from '../src/simulation/world'

const frame = (seconds = 0, mode = 1): AirFrame => ({
  seconds,
  mode,
  count: 4,
  meanX: 1,
  meanZ: 0,
  windX: 3,
  windZ: -1,
})
const air = () => new Float32Array(4 * stride)

test('The rain surface follows the highest real roof, bridge and ramp and leaves water clear', () => {
  const h = template('drizzle', 'line')
  h.parts.push({ ...part('bridge', 'upper', 0, -2, 2), length: 1.75 })
  h.parts.push({ ...part('tunnel', 'tube', 0, -5), length: 1.4, height: 1.7 })
  h.parts.push({ ...part('ramp', 'jump', 4, 0), length: 3, rise: 1.5 })
  const c = compile(h)
  const a = rainCover(c)
  const at = (x: number, z: number) =>
    a.data[Math.floor((z - a.z) * a.v * a.height) * a.width + Math.floor((x - a.x) * a.u * a.width)]
  assert.equal(at(0, 0), 0)
  assert.equal(at(0, -2.5), 2)
  assert(Math.abs(at(0, -5.7) - 1.7) < 0.001)
  assert(Math.abs(at(4, -2) - 1.5 * (2 / 3) ** 2) < 0.05)
  assert.equal(at(2.2, -4), openSea)
  assert(openSea < WATER)
  assert(Math.max(a.width, a.height) <= 256)
})

test('Local effects respect an explicit clear sky, custom weather, reduced motion and a low budget', () => {
  const env = defaults('krabi')
  assert.equal(localWeather(env).name, 'spray')
  assert.equal(localWeather({ ...env, weather: 'clear' }).name, 'clear')
  for (const place of ['wadi', 'giza', 'bagan'] as const)
    assert.equal(localWeather({ ...env, place }).name, 'dust')
  const parent = new T.Group()
  const field = new WeatherField(parent)
  field.bind(compile(template('small', 'line')))
  for (const weather of ['rain', 'snow', 'dust', 'spray'] as const) {
    field.set({ ...env, weather })
    const m = parent.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
    const update = (detail: 'low' | 'medium' | 'high', reduced = false) =>
      field.update(
        { seconds: 0, daylight: 0.8, tick: 0, wind: windAt(env, 2026, 0), detail, reduced },
        new T.Vector3(),
        point(),
        point(0, 0, -12),
        new T.Vector3(0, 1, 0),
      )
    update('high')
    const count = m.geometry.instanceCount
    assert(count <= capacity && count >= 1000)
    assert.equal(m.material.uniforms.lag.value, -1)
    update('low')
    assert(m.geometry.instanceCount < count * 0.4)
    update('medium', true)
    assert(!m.visible)
    update('medium')
    assert(m.visible)
    assert(m.geometry.instanceCount < count)
  }
  const events: string[] = []
  const material = (parent.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>).material
  material.uniforms.ngRoof.value.addEventListener('dispose', () => events.push('map'))
  material.addEventListener('dispose', () => events.push('weather'))
  field.dispose()
  assert.deepEqual(events, ['map', 'weather'])
  assert.equal(parent.children.length, 0)
  assert.deepEqual(particleSeeds(12), particleSeeds(capacity).slice(0, 48))
})

test('Mapped particle memory is copied before unmap and old scenes, seeks and late submissions cannot overwrite a new display', async () => {
  const reads: Parameters<Stream['send']>[1][] = []
  let uploads = 0,
    released = 0
  const engine = new ParticleRuntime(async (safe) => {
    assert(safe)
    return {
      send(_, read) {
        reads.push(read)
        return true
      },
      destroy() {
        released++
      },
    }
  })
  const field = air()
  const poll = (time: number, kind = 1) => engine.sample(frame(time, kind), field, () => uploads++)
  engine.configure('auto', false, false)
  assert.equal(poll(0), undefined)
  await Promise.resolve()
  poll(0)
  poll(0.05)
  assert.equal(reads.length, 2)
  const map = air().fill(42)
  reads[1](map)
  map.fill(0)
  reads[0](air().fill(1))
  assert(Math.abs(poll(0.07)! - 0.02) < 1e-10)
  assert.equal(field[0], 42)
  poll(0.08)
  assert.equal(uploads, 1)
  assert.equal(poll(0.18), 0.13)
  assert.equal(poll(0.19), undefined)
  assert.equal(poll(0.11), undefined)
  reads[2](air().fill(3))
  assert.equal(poll(0.12), undefined)
  reads[3](air().fill(4))
  assert(poll(0.13)! >= 0)
  assert.equal(field[0], 4)
  assert.equal(poll(0.14, 6), undefined)
  engine.reset()
  reads[4](air().fill(5))
  assert.equal(poll(0.15, 6), undefined)
  assert.equal(field[0], 4)
  engine.configure('webgl', false, false)
  reads[5](air().fill(6))
  assert.equal(poll(0.16, 6), undefined)
  assert.equal(field[0], 4)
  assert.equal(released, 1)
  assert.equal(engine.state, 'webgl')
  engine.dispose()
  assert.equal(released, 1)
})

test('A denied, lost, slow or unneeded adapter never blocks WebGL or keeps a stale device alive', async () => {
  let asks = 0,
    released = 0,
    lose = () => {}
  const engine = new ParticleRuntime(async (safe, abort) => {
    asks++
    if (safe) return 'software'
    lose = abort
    return {
      send: () => false,
      destroy() {
        released++
      },
    }
  })
  const output = air()
  const step = () => engine.sample(frame(), output, () => assert.fail())
  for (const choice of ['auto', 'webgpu', 'webgl', 'off'] as const) {
    engine.configure(choice, true, false)
    step()
    engine.configure(choice, false, true)
    step()
  }
  assert.equal(asks, 0)
  engine.configure('auto', false, false)
  step()
  await Promise.resolve()
  assert.equal(engine.state, 'software')
  engine.configure('webgpu', false, false)
  step()
  engine.configure('off', false, false)
  await Promise.resolve()
  assert.equal(released, 1)
  engine.configure('webgpu', false, false)
  step()
  await Promise.resolve()
  lose()
  assert.equal(String(engine.state), 'lost')
  assert.equal(released, 2)
  for (let i = 0; i < 60; i++) step()
  assert.equal(asks, 3)
  engine.configure('webgl', false, false)
  engine.configure('webgpu', false, false)
  step()
  await Promise.resolve()
  for (let i = 0; i < 60; i++) step()
  assert.equal(String(engine.state), 'slow')
  assert.equal(released, 3)
})

test('The roof and wind-blown powder remain in place with motion disabled and reset on changing courses', () => {
  const parent = new T.Group()
  const roof = weatherUniforms()
  const field = new WeatherField(parent, undefined, roof)
  const env = defaults('lofoten')
  const h = template('drift', 'line')
  h.parts.push({ ...part('tunnel', 'tube', 0, -2), length: 1.75, height: 1.95 })
  const room = new T.Vector3()
  const update = (plan = false, low = false) =>
    field.update(
      {
        seconds: 0,
        daylight: 0.4,
        tick: 0,
        wind: windAt(env, 2026, 0),
        detail: low ? 'low' : 'medium',
        reduced: true,
        plan,
      },
      room,
      point(),
      point(0, 0, -12),
      room,
    )
  field.bind(compile(h))
  field.set({ ...env, weather: 'snow' })
  update()
  const shared = roof.ngRoof.value
  assert(shared)
  assert(!parent.children[0].visible)
  assert.equal(roof.ngDeposit.value, 1)
  let count = 0
  shared.addEventListener('dispose', () => count++)
  update(true)
  assert.equal(roof.ngDeposit.value, 0)
  field.set({ ...env, weather: 'dust' })
  update()
  assert(roof.ngDeposit.value < 0)
  update(false, true)
  assert.equal(roof.ngDeposit.value, 0)
  field.set({ ...env, weather: 'rain' })
  update()
  assert.equal(roof.ngRoof.value, shared)
  assert.equal(roof.ngDeposit.value, 0)
  field.bind(compile(template('flat', 'line')))
  assert.equal(count, 1)
  assert(!roof.ngRoof.value)
  update()
  assert(roof.ngRoof.value !== null && roof.ngRoof.value !== shared)
  field.set({ ...env, weather: 'clear' })
  assert.deepEqual(roof.ngRoofUV.value.toArray(), [0, 0, 0, 0])
  assert.equal(roof.ngDeposit.value, 0)
  assert.equal(roof.ngRoof.value, null)
  field.dispose()
  assert.equal(count, 1)
})
test('The local Tokyo shower has a lighter touch than a storm and respects the explicit clear override', () => {
  const tokyo = defaults('tokyo')
  const rain = localWeather(tokyo)
  assert.equal(weatherFor(tokyo), 'rain')
  assert.equal(rain.name, 'rain')
  assert(rain.amount < localWeather({ ...tokyo, weather: 'rain' }).amount && rain.amount > 0.5)
  for (const place of ['tokyo', 'kyoto', 'giza', 'krabi', 'wadi'] as const) {
    const env = { ...tokyo, place, weather: 'clear' as const }
    assert.equal(localWeather(env).name, 'clear')
    assert.equal(weatherFor(env), 'clear')
  }
})

test('The affected R9 Metal renderer uses only WebGL even with an older saved WebGPU request', async () => {
  const text = 'ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon R9 M390, Unspecified Version)'
  assert(singleDevice(text))
  assert(!singleDevice('ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon R9 M395, Unspecified Version)'))
  assert(!singleDevice('AMD Radeon R9 M390'))
  assert(!singleDevice('Apple GPU'))
  assert(!singleDevice(null))
  assert(!avoidDualDevice({ getExtension: () => null } as unknown as WebGL2RenderingContext))
  assert(
    !avoidDualDevice({
      getExtension: () => {
        throw Error('disabled')
      },
    } as unknown as WebGL2RenderingContext),
  )
  let calls = 0
  const runtime = new ParticleRuntime(async () => {
    calls++
    return 'unavailable'
  }, true)
  const frame = { seconds: 4.7, mode: 2, count: 128, meanX: 1, meanZ: 1, windX: 3, windZ: 2 }
  const out = new Float32Array(frame.count * stride)
  const tick = () => runtime.sample(frame, out, () => assert.fail('unexpected upload'))
  for (const mode of ['auto', 'webgpu', 'webgl', 'off'] as const) {
    runtime.configure(mode, false, false)
    assert.equal(tick(), undefined)
    assert.equal(runtime.state, mode === 'off' ? 'off' : mode === 'webgl' ? 'webgl' : 'single')
    runtime.configure(mode, true, false)
    assert.equal(runtime.state, mode === 'off' ? 'off' : 'low')
    runtime.configure(mode, false, true)
    assert.equal(runtime.state, 'off')
  }
  await Promise.resolve()
  assert.equal(calls, 0)
  runtime.dispose()
})

test('A WebGL interruption retires a pending adapter or active transfer until an explicit choice', async () => {
  for (const phase of ['opening', 'transfer'] as const) {
    let calls = 0,
      released = 0
    const reads: Parameters<Stream['send']>[1][] = []
    const engine = new ParticleRuntime(async () => {
      calls++
      return {
        send(_, read) {
          reads.push(read)
          return true
        },
        destroy() {
          released++
        },
      }
    })
    const target = air()
    const sample = () => engine.sample(frame(0.26), target, () => assert.fail('stale particle upload'))
    engine.configure('auto', false, false)
    sample()
    if (phase === 'transfer') {
      await Promise.resolve()
      sample()
      assert.equal(reads.length, 1)
    }
    engine.interrupt()
    engine.interrupt()
    await Promise.resolve()
    reads[0]?.(air().fill(42))
    assert.equal(released, 1)
    assert.equal(engine.state, 'lost')
    for (const [low, reduced] of [
      [true, false],
      [false, false],
      [false, true],
      [false, false],
    ]) {
      engine.configure('auto', low, reduced)
      engine.reset()
      sample()
      await Promise.resolve()
    }
    assert.equal(engine.state, 'lost')
    assert.equal(calls, 1)
    assert.deepEqual(target, air())
    engine.configure('webgl', false, false)
    engine.configure('auto', false, false)
    sample()
    await Promise.resolve()
    assert.equal(String(engine.state), 'ready')
    assert.equal(calls, 2)
    engine.dispose()
    assert.equal(released, 2)
  }
})

test('The displayed weather follows live wind and retains the gust of the last uploaded batch', async () => {
  const flights: { frame: AirFrame; finish: () => void }[] = []
  const runtime = new ParticleRuntime(async () => ({
    send(frame, write) {
      flights.push({ frame, finish: () => write(new Float32Array(frame.count * stride)) })
      return true
    },
    destroy() {},
  }))
  const parent = new T.Group(),
    weather = new WeatherField(parent, runtime)
  const env = { ...defaults('krabi'), weather: 'spray' as const, wind: 6.3, gust: 0.49 }
  weather.set(env)
  const mesh = parent.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  const u = mesh.material.uniforms
  const update = (tick: number) => {
    const wind = windAt(env, 1914, tick)
    weather.update(
      { seconds: tick / 120, tick, wind, daylight: 0.8, detail: 'high', reduced: false },
      new T.Vector3(),
      point(),
      point(0, 0, -12),
      new T.Vector3(0, 1, 0),
    )
    assert.deepEqual(u.gust.value.toArray(), [wind.x, wind.z])
  }
  runtime.configure('auto', false, false)
  update(0)
  await Promise.resolve()
  update(1)
  update(7)
  const [a, b] = flights
  assert.equal(u.lag.value, -1)
  a.finish()
  update(8)
  assert.deepEqual(u.sampleGust.value.toArray(), [a.frame.windX, a.frame.windZ])
  assert.notDeepEqual(u.sampleGust.value, u.gust.value)
  update(9)
  assert.deepEqual(u.sampleGust.value.toArray(), [a.frame.windX, a.frame.windZ])
  b.finish()
  update(10)
  assert.deepEqual(u.sampleGust.value.toArray(), [b.frame.windX, b.frame.windZ])
  assert(Math.abs(u.lag.value - 3 / 120) < 1e-8)
  update(0)
  assert.equal(u.lag.value, -1)
  weather.dispose()
  runtime.dispose()
})
