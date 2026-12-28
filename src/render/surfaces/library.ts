import * as T from 'three'
import { seeded, type Part, type Place } from '../../course/model'
import teak from '../maps/teak.webp'
import turf from '../maps/turf.webp'
import karst from '../maps/karst.webp'
import canopy from '../maps/canopy.webp'
import clouds from '../maps/clouds.webp'
import afterglow from '../maps/afterglow.webp'
import strata from '../maps/strata.webp'

import frond from '../maps/frond.webp'
import jungle from '../maps/jungle.webp'
import spruce from '../maps/spruce.webp'
import marram from '../maps/marram.webp'
import spray from '../maps/spray.webp'
import bougainvillea from '../maps/bougainvillea.webp'

import sakura from '../maps/sakura.webp'
import schist from '../maps/schist.webp'
import facade from '../maps/facade.webp'
const flora = { frond, jungle, spruce, marram, spray, bougainvillea, sakura }
export type Species = keyof typeof flora
import { environments } from '../environments'
const vegetation = {
  waterfall: 'jungle',
  acacia: 'jungle',
  birch: 'jungle',
  sakura: 'sakura',
  palm: 'frond',
  pine: 'spruce',
  bamboo: 'spray',
  flowers: 'bougainvillea',
} as const
const urls = { teak, turf, karst, canopy, clouds, afterglow, strata, schist, facade, ...flora }
type MapName = keyof typeof urls

/** Two independent periodic slope fields. Integer wave numbers put the last texel
 * next to the first even at high magnification. Intermediate mips filter slopes
 * rather than reflected light, so highlights do not shimmer on the horizon. */
function waveSlopes() {
  const size = 256
  const floats = new Float32Array(size * size * 4)
  const data = new Uint8Array(floats.length)
  const rand = seeded(4093)
  const wave = new Float32Array(size)
  for (let i = 0; i < 58; i++) {
    const j = i % 2
    const f = 4 + 26 * rand() ** 2
    const a = rand() * Math.PI
    const sx = Math.round(f * Math.sin(a)),
      sy = Math.round(f * Math.cos(a))
    const phase = rand() * 6.283
    for (let n = 0; n < size; n++) wave[n] = Math.sin(phase + (2 * Math.PI * n) / size)
    const weight = 0.89 / Math.hypot(sx, sy)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4 + j * 2
        const w = wave[(x * sx + y * sy) & 255] * weight
        floats[index] += w * sx
        floats[index + 1] += w * sy
      }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, 128 + floats[i] * 17))
  const map = new T.DataTexture(data, size, size, T.RGBAFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

/** One owner per renderer, shared between scenes. GPU textures are passed as
 * uniforms so disposing an individual prop never destroys a neighbour's maps. */
export class Materials {
  private maps = new Map<MapName, Promise<T.Texture>>()
  private loader = new T.TextureLoader()
  private leaves = new Map<Species, T.Texture>()
  sheet(name: Species) {
    return this.leaves.get(name)
  }
  async loadSheet(name: Species) {
    const map = await this.get(name)
    if (!this.closed) this.leaves.set(name, map)
  }
  readonly waves = waveSlopes()
  readonly uniforms = {
    ngDeckMap: { value: null as T.Texture | null },
    ngDeckProjection: { value: new T.Matrix4() },
    ngDeck: { value: new T.Vector3() },
    ngTeak: { value: null as T.Texture | null },
    ngSchist: { value: null as T.Texture | null },
    ngFacade: { value: null as T.Texture | null },
    ngLights: { value: 1 },
    ngWet: { value: 0 },
    ngGrass: { value: null as T.Texture | null },
    ngCliff: { value: null as T.Texture | null },
    ngLeaves: { value: null as T.Texture | null },
    ngDawn: { value: null as T.Texture | null },
    ngCloud: { value: null as T.Texture | null },
    ngWave: { value: this.waves },
    ngDay: { value: 0.6 },
    ngClock: { value: 0 },
    ngSun: { value: new T.Vector3() },
    ngDisc: { value: new T.Vector3() },
    ngGust: { value: new T.Vector2() },
    ngLantern: { value: 0 },
  }
  private closed = false
  private get(name: MapName) {
    const cached = this.maps.get(name)
    if (cached) return cached
    const task = this.loader
      .loadAsync(urls[name])
      .then((map) => {
        map.name = name
        map.userData.shared = true
        if (name in flora) {
          map.colorSpace = T.SRGBColorSpace
          // Keep the edge pixels of fully transparent leaves from darkening at distance.
          map.anisotropy = 2
          if (this.closed) map.dispose()
          return map
        }
        map.anisotropy = name === 'teak' || name === 'turf' ? 6 : 2
        // The shaders use raw pigment ratios and apply their own sRGB transfer.
        map.wrapS = T.MirroredRepeatWrapping
        if (name !== 'clouds' && name !== 'afterglow') map.wrapT = T.MirroredRepeatWrapping
        if (name === 'facade') map.wrapT = T.RepeatWrapping
        if (this.closed) map.dispose()
        return map
      })
      .catch((error) => {
        this.maps.delete(name)
        throw error
      })
    this.maps.set(name, task)
    return task
  }
  async glass() {
    const map = await this.get('facade')
    if (!this.closed) this.uniforms.ngFacade.value = map
  }
  async prepare(place: Place, progress: (fraction: number) => void, parts: Part[] = []) {
    const u = this.uniforms,
      site = environments[place]
    const bindings: [MapName, { value: T.Texture | null }][] = [
      ['teak', u.ngTeak],
      ['turf', u.ngGrass],
      [site.stone === 'strata' ? 'strata' : 'karst', u.ngCliff],
      ['canopy', u.ngLeaves],
      ['clouds', u.ngCloud],
      ['afterglow', u.ngDawn],
    ]
    if (site.stone === 'schist') bindings.push(['schist', u.ngSchist])
    if (site.windows || parts.some((p) => p.decor === 'skyscraper'))
      bindings.push(['facade', u.ngFacade])
    const extras = new Set(site.plants)
    for (const part of parts) {
      if (part.decor && part.decor in vegetation)
        extras.add(vegetation[part.decor as keyof typeof vegetation])
    }
    for (const name of extras) bindings.push([name, { value: null }])
    let finished = 0
    const maps = await Promise.all(
      bindings.map(async ([name]) => {
        const map = await this.get(name)
        progress(++finished / bindings.length)
        return map
      }),
    )
    return () => {
      // Keep the decoded sources for back/forward navigation. Release the GL
      // storage for stone, facades and foliage used only by the previous hole.
      // Shared maps keep their handles all the way through a round.
      for (const previous of [
        u.ngCliff.value,
        u.ngSchist.value,
        u.ngFacade.value,
        ...this.leaves.values(),
      ]) {
        if (previous && !maps.includes(previous)) {
          previous.dispose()
          previous.needsUpdate = true
        }
      }
      this.leaves.clear()
      u.ngSchist.value = null
      u.ngFacade.value = null
      bindings.forEach(([name, slot], i) => {
        slot.value = maps[i]
        if (name in flora) this.leaves.set(name as Species, maps[i])
      })
    }
  }
  dispose() {
    this.closed = true
    for (const pending of this.maps.values())
      void pending.then(
        (m) => m.dispose(),
        () => {},
      )
    this.maps.clear()
    this.leaves.clear()
    this.waves.dispose()
  }
}
