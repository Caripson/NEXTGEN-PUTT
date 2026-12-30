import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile } from '../src/course/geometry'
import { defaults, originalIds } from '../src/course/model'
import { WeatherField } from '../src/render/weather'
import { airborne } from '../src/render/particles/local'
import { ParticleRuntime } from '../src/render/particles/runtime'
import { weatherUniforms } from '../src/render/particles/cover'
import { windAt } from '../src/simulation/world'
import { original } from './helpers'

test('Each original loads its own air profile. Only one field is allocated, and a clear sky removes it', () => {
  const parent = new T.Group()
  const runtime = new ParticleRuntime()
  const roof = weatherUniforms()
  const field = new WeatherField(parent, runtime, roof)
  const forms = new Set<string>()
  runtime.configure('webgl', false, false)
  for (const id of originalIds) {
    const hole = original(id)
    const c = compile(hole)
    field.bind(c)
    const env = c.hole.conditions
    const info = airborne(env)
    forms.add([info.name, info.pattern].join('/'))
    field.set(env)
    const { tee, cup } = c
    const tick = 335
    const frame = {
      seconds: tick / 120,
      tick,
      wind: windAt(env, 2026, tick),
      detail: 'high' as const,
      daylight: 0.81,
      reduced: false,
    }
    function update(opts: Partial<Parameters<WeatherField['update']>[0]> = {}) {
      field.update(
        { ...frame, ...opts },
        new T.Vector3().copy(tee),
        tee,
        cup,
        new T.Vector3(0.2, 0.8, 0.2),
      )
    }
    update()
    assert.equal(parent.children.length, 1, id)
    const obj = parent.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
    const geometry = obj.geometry
    const count = geometry.instanceCount
    assert(count > 0 && count <= geometry.getAttribute('seed').count)
    assert(obj.visible)
    assert.equal(obj.name, 'Air · ' + info.habitat)
    assert.equal(obj.material.uniforms.pattern.value, info.pattern)
    assert.equal(obj.material.uniforms.canopy.value, env.weather ? 0 : env.vegetation)
    assert.equal(obj.material.uniforms.seconds.value, frame.seconds)
    assert.equal(obj.material.uniforms.ngRoof.value, roof.ngRoof.value)
    if (info.name === 'drift') {
      assert(!geometry.hasAttribute('flight'))
      assert.deepEqual(obj.material.uniforms.drift.value.toArray(), [
        info.speed,
        info.drag,
        info.radius,
      ])
      assert(Math.abs(info.speed) > 0 && info.drag > 0 && info.radius > 0)
    }
    for (const opts of [{ plan: true }, { reduced: true }, { survey: true }]) {
      update(opts)
      assert(!obj.visible)
    }
    runtime.configure('off', false, false)
    update()
    assert(!obj.visible)
    runtime.configure('webgl', false, false)
    update({ detail: 'low' })
    if (info.name === 'rain') assert.ok(obj.visible, 'Keep the local Tokyo shower on low quality')
    assert(!obj.visible || geometry.instanceCount < count * 0.4)
    update()
    assert(obj.visible)
    assert.equal(geometry.instanceCount, count)
    assert.equal(obj.material.uniforms.seconds.value, frame.seconds)
    field.set({ ...env, weather: 'clear' })
    assert.equal(parent.children.length, 0)
    assert.equal(roof.ngRoof.value, null)
  }
  assert.equal(forms.size, 18)
  field.dispose()
  runtime.dispose()
})

test('Only plants depend on vegetation. An explicit weather brush replaces the place effect', () => {
  for (const place of [
    'bled',
    'stockholm',
    'rio',
    'highlands',
    'kyoto',
    'kinderdijk',
    'madeira',
  ] as const) {
    const env = defaults(place)
    assert.equal(airborne({ ...env, vegetation: 0 }).name, 'clear')
    assert.equal(airborne({ ...env, weather: 'rain' }).name, 'rain')
    assert.equal(airborne({ ...env, weather: 'rain' }).pattern, 0)
    assert.equal(airborne({ ...env, weather: 'snow' }).pattern, 0)
    const soMany = airborne({ ...env, vegetation: 2 })
    assert(soMany.amount > 0 && soMany.amount <= 1)
  }
  for (const place of ['singapore', 'waitomo'] as const) {
    const env = defaults(place)
    assert.deepEqual(airborne(env), airborne({ ...env, vegetation: 0 }))
    assert.equal(airborne(env).name, 'drift')
  }
})
