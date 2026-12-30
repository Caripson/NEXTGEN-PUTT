import { nearestDeck } from './surfaces/footprint'
import { weatherFor } from '../course/weather'
import * as T from 'three'
import { CUP_DEPTH, WATER, type Course } from '../course/geometry'
import { WeatherField } from './weather'
import type { Motion } from '../replay/flight'
import { SnowTracks } from './surfaces/tracks'
import type { ParticleRuntime } from './particles/runtime'
import { daylightRig } from '../course/sky'
import { clamp, type Conditions, type Place, type Point, type Weather } from '../course/model'
import { WATER_LAYER, WORLD_LAYER, type SceneTime } from './types'
import { disposeTree, markLayer, type PendingMaterials } from './art'

import { environments } from './environments'

const rgb = (hex: number) => new T.Color(hex).convertLinearToSRGB()
import type { Materials } from './surfaces/library'
import type { contact } from './surfaces/contact'
import { anchorShadow } from './surfaces/aerial'
import { PlanarReflection, reflectingSurface, unbindDeck, bindDeck } from './surfaces/reflection'
import { Waterline } from './surfaces/waterline'
import type { WaterEntry } from '../replay/immersion'
import { oceanVertex, waterSheet, waveRoom } from './surfaces/tide'
import { skyFragment, oceanFragment } from './surfaces/climate'

export class Atmosphere {
  group = new T.Group()
  hemi = new T.HemisphereLight()
  key = new T.DirectionalLight()
  fog = new T.FogExp2(0xffcc99)
  private sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  private water: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private uniforms
  private ocean = new PlanarReflection()
  private rim = new Waterline()
  private deck = new PlanarReflection()
  private polish!: ReturnType<typeof reflectingSurface>
  private localLevel?: number
  private frame = 0
  private place: Place
  private site!: Course
  private live?: Conditions
  private angle: number
  private weather: Weather = 'clear'
  private field: WeatherField
  private tracks?: SnowTracks
  constructor(
    c: Course,
    private maps: Materials,
    plan: ReturnType<typeof contact>,
    particles?: ParticleRuntime,
  ) {
    this.field = new WeatherField(this.group, particles, maps.uniforms)
    this.place = c.hole.conditions.place
    const [zenith, horizon, deep, shallow, angle] = environments[this.place].palette
    this.angle = angle
    this.uniforms = {
      ...maps.uniforms,
      ...this.rim.uniforms,
      ...plan,
      sun: { value: new T.Vector3() },
      ngNight: { value: new T.Vector4() },
      zenith: { value: rgb(zenith) },
      horizon: { value: rgb(horizon) },
      deep: { value: rgb(deep) },
      shallow: { value: rgb(shallow) },
      hazeColor: { value: new T.Color() },
      veil: { value: 0 },
      storm: { value: environments[this.place].storm ?? 0 },
      cavern: { value: this.place === 'cenote' || this.place === 'waitomo' ? 1 : 0 },
      visibility: { value: 0 },
      shelter: { value: environments[this.place].climate.shelter },
      ngRefractBed: { value: false },
      ngStrike: { value: new T.Vector4(0, 0, -1, 0) },
      ngBelow: { value: new T.Vector3() },
      ngRefract: { value: null as T.Texture | null },
      time: { value: 0 },
      day: { value: 0.6 },
      wind: { value: new T.Vector2() },
      current: { value: new T.Vector2() },
      pocket: { value: new T.Vector2() },
      reflection: { value: this.ocean.map },
      reflecting: { value: 0 },
      reflectionProject: { value: this.ocean.project },
      room: { value: 1 },
      desert: { value: environments[this.place].dry ? 1 : 0 },
    }
    this.sky = new T.Mesh(
      new T.SphereGeometry(195, 28, 18),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 dir;
        void main(){
          dir=position;
          vec4 pos=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position=pos.xyww;
        }`,
        fragmentShader: skyFragment,
      }),
    )
    // Draw the opaque course first. Depth rejection then saves the procedural
    // water and cloud shading on covered pixels, including in the reflection.
    this.sky.userData.drifting = true
    this.sky.renderOrder = 80
    markLayer(this.sky, WORLD_LAYER)
    this.water = new T.Mesh(
      waterSheet(!!environments[this.place].dry),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: oceanVertex,
        fragmentShader: oceanFragment,
      }),
    )
    this.setCup(c)
    this.water.layers.set(WATER_LAYER)
    this.water.renderOrder = 70
    this.water.rotation.x = -Math.PI / 2
    this.water.position.y = WATER
    this.key.castShadow = true
    const cam = this.key.shadow.camera
    Object.assign(cam, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 87 })
    cam.updateProjectionMatrix()
    this.key.shadow.bias = -0.00028
    this.key.shadow.normalBias = 0.018
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.layers.enableAll()
    this.hemi.layers.enableAll()
    this.group.add(this.sky, this.water, this.hemi, this.key, this.key.target)
  }
  // A low green may have its cup bottom below the sea plane. Only compile a
  // cutout for that case, keeping early depth rejection on ordinary courses.
  setCup(c: Course, plan?: ReturnType<typeof contact>) {
    if (c !== this.site) this.clearTracks()
    if (plan) {
      this.uniforms.ngContact.value = plan.ngContact.value
      this.uniforms.ngPlan.value = plan.ngPlan.value
    }
    this.site = c
    this.field.bind(c)
    this.live = undefined
    this.invalidateMaps()
    this.uniforms.room.value = waveRoom(c)
    this.uniforms.reflecting.value = 0
    this.setWeather(c.hole.conditions)
    const low = c.cup.y - CUP_DEPTH <= WATER && c.hole.parts.some((p) => p.kind === 'cup')
    const m = this.water.material
    this.uniforms.pocket.value.set(c.cup.x, c.cup.z)
    if (low !== Boolean(m.defines.LOW_CUP)) {
      if (low) m.defines.LOW_CUP = 1
      else delete m.defines.LOW_CUP
      m.needsUpdate = true
    }
  }
  impact(entry?: WaterEntry) {
    const u = this.uniforms
    if (!entry?.active || !entry.sea || entry.dry) {
      u.ngStrike.value.z = -1
      return
    }
    const { origin, centre, t, force } = entry
    u.ngStrike.value.set(origin.x, origin.z, t, force)
    u.ngBelow.value.set(centre.x, centre.y, centre.z)
  }
  private setWeather(env: Conditions) {
    if (this.live === env) return
    const local = weatherFor(env)
    const rain = local === 'rain'
    if (!this.live || rain !== this.polish.wet) {
      this.polish = reflectingSurface(this.site, rain)
      this.deck.clear()
    }
    const previous = this.live
    this.live = env
    if (
      previous &&
      previous.weather === env.weather &&
      previous.place === env.place &&
      previous.vegetation === env.vegetation &&
      previous.wind === env.wind &&
      previous.bearing === env.bearing
    )
      return
    this.weather = local
    // Integrate the steady wind only. Multiplying an instantaneous gust
    // by the replay clock would make a late wave jump several metres.
    const theta = env.bearing * T.MathUtils.DEG2RAD
    this.uniforms.ngSnowWind.value.set(Math.sin(theta), -Math.cos(theta))
    this.uniforms.current.value.set(Math.sin(theta), -Math.cos(theta)).multiplyScalar(env.wind)
    this.uniforms.veil.value =
      this.weather === 'mist' ? 1 : this.weather === 'snow' ? 0.91 : this.weather === 'rain' ? 0.83 : 0
    this.uniforms.ngWet.value = this.weather === 'rain' ? 1 : 0
    this.uniforms.storm.value = Math.max(
      environments[this.place].storm ?? 0,
      this.weather === 'rain'
        ? 0.86
        : this.weather === 'snow'
          ? 0.72
          : this.weather === 'mist'
            ? 0.57
            : 0,
    )
    this.field.set(env)
  }
  clearTracks() {
    this.tracks?.map.dispose()
    this.tracks = undefined
    this.uniforms.ngSnowMap.value = null
    this.uniforms.ngSnowGrid.value.set(0, 0, 0, 0)
  }
  update(
    time: SceneTime,
    cam: T.PerspectiveCamera,
    focus: T.Vector3,
    ball: Point,
    motion?: Motion,
    replay = false,
  ) {
    // Keep sea-level haze on the horizon. A camera lifted to inspect a small
    // green should still be able to distinguish rail, turf and sand from above.
    const altitude = Math.max(1, cam.position.y - focus.y)
    this.fog.density = Math.min(this.place === 'vik' ? 0.0186 : 0.009, 0.225 / altitude)
    // Auto may retain a compiled shadow program for this hole. A zero
    // intensity prevents the last cached shadow from sticking to the turf.
    this.key.shadow.intensity = time.detail === 'low' ? 0 : 1
    const shadowSize =
      time.detail === 'low' ? this.key.shadow.mapSize.x : time.detail === 'high' ? 2048 : 1024
    if (this.key.shadow.mapSize.x !== shadowSize) {
      this.key.shadow.map?.dispose()
      this.key.shadow.map = null
      this.key.shadow.mapSize.set(shadowSize, shadowSize)
    }
    const u = this.uniforms
    u.time.value = time.reduced ? 0 : time.seconds
    const day = (u.day.value = time.daylight)
    const env = time.ambience ?? this.site.hole.conditions
    this.setWeather(env)
    u.ngRainRings.value =
      time.reduced || time.particlesOff || time.plan || time.survey ? 0 : u.ngWet.value
    if (this.weather === 'snow') {
      // Use the round clock, including the original shot time in a replay.
      u.ngAccumulation.value = time.reduced ? 0.55 : 1 - Math.exp(-Math.max(0, time.seconds) / 17)
      if (motion && !this.tracks) this.tracks = new SnowTracks(this.site)
      if (this.tracks) {
        this.tracks.update(time.seconds, motion, replay)
        u.ngSnowMap.value = this.tracks.map
        u.ngSnowGrid.value.copy(this.tracks.grid)
      }
    } else if (this.tracks) this.clearTracks()
    if (time.reduced) u.wind.value.copy(u.current.value)
    else u.wind.value.set(time.wind.x, time.wind.z)
    this.localLevel = time.survey || time.plan ? undefined : nearestDeck(this.polish.decks, ball)
    const rig = daylightRig(env, this.angle, cam.aspect, day)
    const sun = u.sun.value.set(rig.x, rig.y, rig.z).normalize()
    u.ngNight.value.set(rig.index, rig.moons, rig.phase, rig.illumination)
    u.ngDisc.value.copy(sun)
    this.sky.position.copy(cam.position)
    this.water.position.x = cam.position.x
    this.water.position.z = cam.position.z
    // World-space sampling keeps waves the same size as the survey expands.
    this.water.scale.setScalar(
      Math.max(1, (cam.position.distanceTo(focus) * Math.max(cam.aspect, 1)) / 85),
    )
    this.hemi.color.set(0xb7d2fa).lerp(new T.Color(0xfff8f1), day)
    this.hemi.groundColor.set(0x696686).lerp(new T.Color(0xc0a585), day)
    this.hemi.intensity = 1.37 + day * 0.61
    this.key.color
      .set(0xd3adff)
      .lerp(new T.Color(0xffc583), clamp(day * 2, 0, 1))
      .lerp(new T.Color(0xfff1de), day ** 2)
    this.key.intensity = (1.14 + day * 2.99) * (this.place === 'vik' ? 0.682 : 1)
    this.key.target.position.copy(focus)
    this.key.position.copy(this.key.target.position).addScaledVector(sun, 31)
    // Keep a minimum elevation so that even a setting sun lights the
    // horizontal green. Grazing light rakes across the garden and rails.
    this.key.position.y += this.place === 'kyoto' ? 8.95 : 9.25 + day * 8.6
    this.fog.color
      .set(0x694e80)
      .lerp(new T.Color(0xffbd8c), clamp(day * 1.75, 0, 1))
      .lerp(new T.Color(0xbdd7dd), day ** 2)
    if (this.place === 'vik')
      this.fog.color.set(0x282f56).lerp(new T.Color(0xbfced0), Math.min(1, day * 1.286))
    if (this.place === 'singapore') {
      this.fog.color.set(0x674a8c).lerp(new T.Color(0xc3cae1), day)
      this.fog.density = Math.min(0.0147, 0.26 / altitude)
    }
    if (this.place === 'wadi') {
      this.fog.color.set(0x8e5361).lerp(new T.Color(0xffc28e), day)
      this.fog.density = Math.min(0.0138, 0.257 / altitude)
    }
    if (this.place === 'giza') {
      this.fog.color.set(0xb07065).lerp(new T.Color(0xfad4ab), day)
      this.fog.density = Math.min(0.016, 0.256 / altitude)
    }
    if (this.place === 'highlands') {
      this.fog.color.set(0x646e8c).lerp(new T.Color(0xb6ccd5), day)
      this.fog.density = Math.min(0.0105, 0.229 / altitude)
    }
    if (this.place === 'cenote') {
      this.fog.density = Math.min(0.042, 0.35 / altitude)
      this.fog.color.set(0x0b2538).lerp(new T.Color(0x318997), day)
      this.hemi.color.set(0xc8eeff)
      this.hemi.groundColor.set(0x319fa5)
      this.hemi.intensity = 1.1 + day * 0.6
      this.key.color.set(0xd2faff)
      this.key.position.y += 28
      this.key.intensity = 1.48 + day * 2
    }
    if (this.place === 'kyoto') {
      this.fog.density = Math.min(0.0136, 0.204 / altitude)
      this.fog.color.set(0x514565).lerp(new T.Color(0xffc399), Math.min(1, day * 1.24))
      this.hemi.groundColor.lerp(new T.Color(0x527761), 0.54)
      this.key.color.lerp(new T.Color(0xffcc88), day)
    } else if (this.place === 'krabi') {
      this.fog.color.set(0x735277).lerp(new T.Color(0xffc987), Math.min(1, 1.7 * day))
      this.fog.density = Math.min(0.0071, 0.225 / altitude)
    } else if (this.place === 'stockholm' || this.place === 'tylosand') {
      this.hemi.color.lerp(new T.Color(0x9accff), 0.32 * day)
    } else if (this.place === 'madeira' || this.place === 'kinderdijk') {
      this.key.color.lerp(new T.Color(0xffefd0), day)
    }
    if (rig.moons > 0 && this.place !== 'cenote') {
      // Keep the ball readable on a moonless night. The key moves with
      // the moon while the hemisphere gets cool, diffuse sky light.
      this.key.color.lerp(new T.Color(0xc8e1ff), rig.moons)
      this.key.intensity *= 1 + rig.moons * (0.77 * rig.illumination - 0.214)
      this.hemi.color.lerp(new T.Color(0x9bceff), rig.moons * 0.79)
      this.fog.color.lerp(new T.Color(0x304774), rig.moons * 0.7)
    }
    const effect = this.weather
    if (effect === 'rain' || effect === 'snow' || effect === 'mist') {
      const density = effect === 'mist' ? 0.057 : effect === 'snow' ? 0.041 : 0.031
      this.fog.density = Math.max(this.fog.density, Math.min(density, 0.42 / altitude))
      this.fog.color.set(0x505675).lerp(new T.Color(effect === 'rain' ? 0xb0becd : 0xd9e4ed), day)
      this.key.intensity *= effect === 'rain' ? 0.51 : 0.71
      this.key.color.lerp(new T.Color(0xd0e9fa), 0.5)
      this.hemi.color.lerp(new T.Color(0xd3e7ed), 0.63)
    }
    // Keep silhouettes separated along the much longer back nine. A
    // high survey camera should always see the course below the weather.
    switch (this.place) {
      case 'bagan':
        this.fog.color.set(0x744469).lerp(new T.Color(0xffc284), Math.min(1, day * 1.51))
        this.fog.density = Math.min(0.0182, 0.255 / altitude)
        this.key.color.lerp(new T.Color(0xffb066), 0.38)
        break
      case 'waitomo':
        this.fog.density = Math.min(0.025, 0.32 / altitude)
        this.fog.color.set(0x04112b).lerp(new T.Color(0x0d5364), day)
        this.hemi.color.set(0x85e0ff)
        this.hemi.groundColor.set(0x0981a5)
        this.hemi.intensity = 0.92 + day * 0.89
        this.key.color.set(0x99deff)
        this.key.position.y += 19
        this.key.intensity = 1.28 + day * 1.65
        break
      case 'bled':
        this.fog.color.set(0x414362).lerp(new T.Color(0xc9dcec), day)
        this.fog.density = Math.min(0.0092, 0.26 / altitude)
        break
      case 'lofoten':
        this.fog.color.set(0x2d4372).lerp(new T.Color(0xb9def9), day)
        this.fog.density = Math.min(effect === 'mist' ? 0.039 : 0.011, 0.24 / altitude)
        this.key.color.set(0xb1d5ff)
        this.key.intensity = 1.79 + day * 2.15
        break
      case 'tokyo':
        this.fog.color.set(0x473b79).lerp(new T.Color(0xb7d2ef), day)
        this.fog.density = Math.min(0.0145, 0.26 / altitude)
        this.hemi.groundColor.set(0x893384)
        break
      case 'rio':
        this.fog.color.set(0x3f416a).lerp(new T.Color(0xcbe4f3), day)
        this.fog.density = Math.min(0.0117, 0.24 / altitude)
        break
    }
    if (effect === 'dust' && this.live?.weather === 'dust') {
      this.fog.color.lerp(new T.Color(0xf4af68), 0.2 + 0.22 * day)
      this.fog.density = Math.max(this.fog.density, Math.min(0.0225, 0.297 / altitude))
    }
    const { key, fill } = environments[this.place].climate
    // A shadowless renderer needs more diffuse light on vertical faces.
    // Leave night skies and lamps legible when the local clock advances.
    const contrast = (time.detail === 'low' ? 0.47 : 1) * (0.62 + 0.38 * day)
    this.hemi.intensity *= 1 + (fill - 1) * contrast
    this.key.intensity *= 1 + (key - 1) * contrast
    anchorShadow(this.key, focus)
    this.key.shadow.normalBias = time.detail === 'high' ? 0.0105 : 0.017
    this.uniforms.hazeColor.value.copy(this.fog.color).convertLinearToSRGB()
    this.field.update(time, focus, ball, this.site.cup, sun)
  }
  /** Render targets lose their contents on a context reset. The camera
   * can be stationary when it returns, so invalidate the cached views. */
  invalidateMaps() {
    this.ocean.clear()
    this.rim.clear(this.site)
    this.deck.clear()
    unbindDeck(this.uniforms)
  }
  reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    cam: T.PerspectiveCamera,
    detail: SceneTime['detail'],
  ) {
    const high = detail === 'high'
    if (!environments[this.place].dry) this.rim.capture(renderer, scene, detail)
    const visibility = detail === 'low' ? 0 : (environments[this.place].visibility ?? 0)
    this.uniforms.ngRefractBed.value = high
    this.uniforms.visibility.value = visibility
    this.uniforms.ngRefract.value = visibility ? this.maps.water.sunlight() : null
    unbindDeck(this.uniforms)
    // Alternate the sea and deck passes to keep the expensive frames apart.
    const index = this.frame++
    // Neither the enclosed pond nor the moored fishing harbour has fast
    // traffic. Once the eye settles reuse the same projection a little
    // longer. Waves, fish, bobbing hulls and refraction still update live.
    const pond = this.place === 'kyoto'
    const seaSize = environments[this.place].dry || detail === 'low' ? 0 : high ? 784 : 384
    const quiet = (pond || this.place === 'lofoten') && this.ocean.still(cam)
    const period = (high ? 2 : 4) + (quiet ? 2 : 0)
    const sea = this.ocean.render(renderer, scene, cam, this.sky, seaSize, index % period === 0)
    this.uniforms.reflecting.value = sea ? 1 : 0
    const { pool, wet, decks } = this.polish
    const level = this.localLevel ?? this.polish.level
    const extent = this.localLevel !== undefined ? decks.get(this.localLevel)! : this.polish.extent
    if (level === undefined || detail === 'low' || (!high && !pool && !wet)) return
    const active = this.deck.render(
      renderer,
      scene,
      cam,
      this.sky,
      high ? 592 : 348,
      index % (high ? (!pool && !wet && this.deck.still(cam) ? 8 : 4) : 6) === 1,
      level,
      0.014,
      extent,
    )
    if (active) bindDeck(this.uniforms, this.deck, level)
  }
  backdrop(show: boolean) {
    this.sky.visible = show
    this.water.visible = show
    if (!show) unbindDeck(this.uniforms)
  }
  dispose(pending?: PendingMaterials) {
    this.clearTracks()
    unbindDeck(this.uniforms)
    this.rim.dispose()
    this.ocean.dispose()
    this.deck.dispose()
    this.field.dispose(pending)
    disposeTree(this.group, pending)
  }
}
