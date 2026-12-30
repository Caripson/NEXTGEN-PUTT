import * as T from 'three'
import { weatherUniforms } from '../particles/cover'
import { shows } from '../particles/festival'
import { SeaLight } from './caustics'
import { Skybox } from './skybox'
import { type Part, type Panorama, type Place } from '../../course/model'
import teak from '../maps/teak.webp'
import sugi from '../maps/sugi.webp'
import turf from '../maps/turf.webp'
import erosion from '../maps/erosion.png'
import karst from '../maps/karst.webp'
import canopy from '../maps/canopy.webp'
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
  larch: 'spruce',
  pine: 'spruce',
  bamboo: 'spray',
  flowers: 'bougainvillea',
} as const
const urls = { erosion, teak, sugi, turf, karst, canopy, strata, schist, facade, ...flora }
type MapName = keyof typeof urls

/** One owner per renderer, shared between scenes. GPU textures are passed as
 * uniforms so disposing an individual prop never destroys a neighbour's maps. */
export class Materials {
  private maps = new Map<MapName, Promise<T.Texture>>()
  private loader = new T.TextureLoader()
  readonly skybox = new Skybox(this.loader)
  private leaves = new Map<Species, T.Texture>()
  sheet(name: Species) {
    return this.leaves.get(name)
  }
  async loadSheet(name: Species) {
    const map = await this.get(name)
    if (!this.closed) this.leaves.set(name, map)
  }
  readonly water = new SeaLight()
  readonly waves = this.water.waves
  readonly uniforms = {
    ngBall: { value: new T.Vector4(0, 0, 0, 0) },
    ngDeckMap: { value: null as T.Texture | null },
    ngDeckProjection: { value: new T.Matrix4() },
    ngDeck: { value: new T.Vector3() },
    ngTeak: { value: null as T.Texture | null },
    ngTimber: { value: null as T.Texture | null },
    ngCedar: { value: 0 },
    ngErosion: { value: null as T.Texture | null },
    ngSchist: { value: null as T.Texture | null },
    ngFacade: { value: null as T.Texture | null },
    ngLights: { value: 1 },
    ngWet: { value: 0 },
    ngRainRings: { value: 0 },
    ngAccumulation: { value: 0 },
    ngSnowMap: { value: null as T.DataTexture | null },
    ngSnowGrid: { value: new T.Vector4() },
    ngSnowWind: { value: new T.Vector2() },
    ngMoisture: { value: 0 },
    ...weatherUniforms(),
    ngPondEntry: { value: new T.Vector4(0, 0, -1, 0) },
    ngPondHeight: { value: new T.Vector3() },
    ngColours: { value: shows.krabi.lights },
    ngSalute: { value: new T.Vector4(-1, 1, 0, 1) },
    ngGrass: { value: null as T.Texture | null },
    ngCliff: { value: null as T.Texture | null },
    ngLeaves: { value: null as T.Texture | null },
    ...this.skybox.uniforms,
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
        map.anisotropy = name === 'teak' || name === 'sugi' || name === 'turf' ? 6 : 2
        // The shaders use raw pigment ratios and apply their own sRGB transfer.
        map.wrapS = T.MirroredRepeatWrapping
        map.wrapT = T.MirroredRepeatWrapping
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
  async prepare(
    place: Place,
    progress: (fraction: number) => void,
    parts: Part[] = [],
    selection?: Panorama,
    high = false,
  ) {
    const u = this.uniforms,
      site = environments[place]
    const bindings: [MapName, { value: T.Texture | null }][] = [
      ['teak', u.ngTeak],
      ['turf', u.ngGrass],
      [site.stone === 'strata' ? 'strata' : 'karst', u.ngCliff],
      ['canopy', u.ngLeaves],
    ]
    if (place === 'kyoto') bindings.push(['sugi', u.ngTimber])
    if (site.ridges) bindings.push(['erosion', u.ngErosion])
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
    const advance = () => progress(++finished / (bindings.length + 1))
    const [sky, maps] = await Promise.all([
      this.skybox.prepare(place, selection, high).then((ready) => {
        advance()
        return ready
      }),
      Promise.all(
        bindings.map(async ([name]) => {
          const map = await this.get(name)
          advance()
          return map
        }),
      ),
    ])
    return () => {
      sky()
      u.ngCedar.value = place === 'kyoto' ? 1 : 0
      u.ngMoisture.value = site.climate.moisture
      // Keep the decoded sources for back/forward navigation. Release the GL
      // storage for stone, facades and foliage used only by the previous hole.
      // Shared maps keep their handles all the way through a round.
      for (const previous of [
        u.ngTimber.value,
        u.ngCliff.value,
        u.ngErosion.value,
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
      u.ngErosion.value = null
      u.ngSchist.value = null
      u.ngFacade.value = null
      bindings.forEach(([name, slot], i) => {
        slot.value = maps[i]
        if (name in flora) this.leaves.set(name as Species, maps[i])
      })
      if (place !== 'kyoto') u.ngTimber.value = u.ngTeak.value
    }
  }
  /** Only the bindings of the visible place. Cached maps from another
   * place should stay off the GPU until needed again. */
  get boundMaps() {
    const u = this.uniforms
    return [
      u.ngSky.value,
      u.ngGrass.value,
      u.ngTeak.value,
      u.ngCedar.value ? u.ngTimber.value : null,
      u.ngCliff.value,
      u.ngLeaves.value,
      u.ngErosion.value,
      u.ngSchist.value,
      u.ngFacade.value,
      ...this.leaves.values(),
    ].filter((map): map is T.Texture => !!map)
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
    this.skybox.dispose()
    this.water.dispose()
  }
}
