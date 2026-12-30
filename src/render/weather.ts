import { airborne } from './particles/local'
import { driftFragment, driftVertex } from './particles/drift'
import * as T from 'three'
import { DEG, type Conditions, type Point } from '../course/model'
import type { Course } from '../course/geometry'
import { WATER_LAYER, type SceneTime } from './types'
import { petalShape } from './objects/petal'
import { disposeTree, type PendingMaterials } from './art'
import { rainCover, weatherUniforms } from './particles/cover'
import { capacity, particleSeeds, stride, type ParticleRuntime } from './particles/runtime'
import { weatherVertex, weatherFragment } from './particles/shading'

const styles = {
  rain: [1, capacity],
  snow: [2, 1880],
  petals: [3, 526],
  fireflies: [4, 224],
  dust: [5, 2280],
  spray: [6, 2390],
  drift: [7, 256],
} as const

/** One depth-tested draw for every drop in the field. The interleaved
 * stream is only updated when a fresh WebGPU dispatch has completed. */
function particles(
  petals: boolean,
  local: boolean,
  { ngRoof, ngRoofUV, ngAirLamps, ngAirGrid, ngAirGain }: ReturnType<typeof weatherUniforms>,
) {
  const max = petals ? styles.petals[1] : local ? styles.drift[1] : capacity
  const g = new T.InstancedBufferGeometry()
  let motion: T.InstancedInterleavedBuffer | undefined
  if (petals) petalShape(g)
  else {
    g.setIndex([0, 1, 2, 2, 3, 0])
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    )
    if (!local) {
      motion = new T.InstancedInterleavedBuffer(new Float32Array(max * stride), stride)
      motion.setUsage(T.DynamicDrawUsage)
      g.setAttribute('flight', new T.InterleavedBufferAttribute(motion, 4, 0))
      g.setAttribute('velocity', new T.InterleavedBufferAttribute(motion, 4, 4))
    }
  }
  g.setAttribute('seed', new T.InstancedBufferAttribute(particleSeeds(max), 4))
  const uniforms = {
    seconds: { value: 0 },
    lag: { value: -1 },
    sampleGust: { value: new T.Vector2() },
    ngRoof,
    ngRoofUV,
    ngAirLamps,
    ngAirGrid,
    ngAirGain,
    exposure: { value: 1 },
    eddies: { value: false },
    floorLevel: { value: 0 },
    gust: { value: new T.Vector2() },
    mean: { value: new T.Vector2() },
    centre: { value: new T.Vector3() },
    ball: { value: new T.Vector3() },
    cup: { value: new T.Vector3() },
    sun: { value: new T.Vector3() },
    effect: { value: 0 },
    pattern: { value: 0 },
    canopy: { value: 0 },
    drift: { value: new T.Vector3() },
    bright: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: petals ? { NG_PETALS: 1 } : {},
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    vertexShader: local ? driftVertex : weatherVertex(petals),
    fragmentShader: local ? driftFragment : weatherFragment,
  })
  const obj = new T.Mesh(g, mat)
  obj.frustumCulled = false
  obj.renderOrder = 4
  obj.layers.set(WATER_LAYER)
  return { obj, uniforms, motion }
}

export class WeatherField {
  private field?: ReturnType<typeof particles>
  private style?: keyof typeof styles
  private amount = 1
  private exposure = 1
  private site?: Course
  constructor(
    private parent: T.Group,
    private runtime?: ParticleRuntime,
    private outside = weatherUniforms(),
  ) {}
  bind(c: Course) {
    if (c === this.site) return
    this.site = c
    this.releaseCover()
  }
  private releaseCover() {
    const u = this.outside
    u.ngRoof.value?.dispose()
    u.ngRoof.value = null
    u.ngRoofUV.value.set(0, 0, 0, 0)
    u.ngDeposit.value = 0
  }
  dispose(pending?: PendingMaterials) {
    this.releaseCover()
    if (this.field) disposeTree(this.field.obj, pending)
    this.field = undefined
    this.style = undefined
    this.runtime?.reset()
  }
  set(env: Conditions) {
    const { name, amount, exposure, pattern, speed, drag, radius, habitat } = airborne(env)
    this.amount = amount
    this.exposure = exposure
    const empty = name === 'clear' || name === 'mist'
    const petals = name === 'petals',
      local = name === 'drift'
    if (
      this.field &&
      (empty || petals !== (this.style === 'petals') || local !== (this.style === 'drift'))
    )
      this.dispose()
    if (empty) return
    if (!this.field) {
      this.field = particles(petals, local, this.outside)
      this.parent.add(this.field.obj)
    }
    if (this.style !== name) this.runtime?.reset()
    this.style = name
    const { obj, uniforms } = this.field
    uniforms.mean.value.set(
      Math.sin(env.bearing * DEG) * env.wind,
      -Math.cos(env.bearing * DEG) * env.wind,
    )
    obj.name = `Air · ${pattern ? habitat : name}`
    uniforms.pattern.value = pattern
    uniforms.canopy.value = env.weather ? 0 : Math.min(1.47, env.vegetation)
    uniforms.drift.value.set(speed, drag, radius)
    uniforms.effect.value = styles[name][0]
    obj.material.blending = name === 'fireflies' ? T.AdditiveBlending : T.NormalBlending
  }
  update(t: SceneTime, focus: T.Vector3, ball: Point, cup: Point, sun: T.Vector3) {
    if (!this.field || !this.style) return
    const { obj, uniforms, motion } = this.field
    obj.visible =
      !t.plan &&
      !t.survey &&
      !t.reduced &&
      !t.particlesOff &&
      this.runtime?.state !== 'off' &&
      !(t.detail === 'low' && this.exposure < 1 && this.style !== 'rain')
    // Pausing particles does not take the roof off a tunnel or remove
    // the snow already resting on a rail. Plan mode keeps materials clear.
    const deposit = this.style === 'snow' ? 1 : this.style === 'dust' ? -this.exposure : 0
    this.outside.ngDeposit.value = t.plan || (t.detail === 'low' && deposit < 0) ? 0 : deposit
    const shelter = this.style === 'rain' || this.outside.ngDeposit.value !== 0
    if (!obj.visible && !shelter) return
    if (!uniforms.ngRoof.value && this.site) {
      const { x, z, u, v, width, height, data } = rainCover(this.site)
      const map = new T.DataTexture(data, width, height, T.RedFormat, T.FloatType)
      map.needsUpdate = true
      uniforms.ngRoof.value = map
      uniforms.ngRoofUV.value.set(x, z, u, v)
    }
    if (!obj.visible) return
    uniforms.floorLevel.value = Math.min(this.site?.tee.y ?? cup.y, cup.y)
    uniforms.seconds.value = t.seconds
    uniforms.centre.value.copy(focus)
    uniforms.ball.value.copy(ball)
    uniforms.cup.value.copy(cup)
    uniforms.sun.value.copy(sun)
    uniforms.gust.value.set(t.wind.x, t.wind.z)
    uniforms.bright.value = t.daylight
    uniforms.exposure.value = this.exposure
    uniforms.eddies.value =
      t.detail !== 'low' &&
      this.style !== 'petals' &&
      this.style !== 'fireflies' &&
      this.style !== 'drift'
    const count = Math.floor(
      this.amount *
        styles[this.style][1] *
        (t.detail === 'high' ? 1 : t.detail === 'medium' ? 0.66 : 0.32),
    )
    obj.geometry.instanceCount = count
    uniforms.lag.value = -1
    if (this.runtime && t.detail !== 'low' && motion && this.style !== 'fireflies') {
      const { x, z } = t.wind,
        mean = uniforms.mean.value
      const delay = this.runtime.sample(
        {
          seconds: t.seconds,
          mode: uniforms.effect.value,
          count,
          meanX: mean.x,
          meanZ: mean.y,
          windX: x,
          windZ: z,
        },
        motion.array as Float32Array,
        (batch) => {
          uniforms.sampleGust.value.set(batch.windX, batch.windZ)
          motion.clearUpdateRanges()
          motion.addUpdateRange(0, count * stride)
          motion.needsUpdate = true
        },
      )
      if (delay !== undefined) uniforms.lag.value = Math.max(0, delay)
    }
  }
}
