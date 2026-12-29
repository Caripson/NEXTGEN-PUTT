import * as T from 'three'
import { skyFor } from '../../course/sky'
import type { Conditions, Panorama, Place } from '../../course/model'
import cumulus2 from '../maps/sky-kloofendal-2k.webp'
import cumulus4 from '../maps/sky-kloofendal-4k.webp'
import rays2 from '../maps/sky-kloppenheim-2k.webp'
import rays4 from '../maps/sky-kloppenheim-4k.webp'
import glow2 from '../maps/sky-qwantani-2k.webp'
import glow4 from '../maps/sky-qwantani-4k.webp'

interface Capture {
  url: string
  disc: readonly [number, number, number]
}

const captures: Record<Panorama, readonly [Capture, Capture]> = {
  cumulus: [
    { url: cumulus2, disc: [0.59497, 0.53223, 0] },
    { url: cumulus4, disc: [0.59509, 0.53174, 0.21] },
  ],
  rays: [
    { url: rays2, disc: [0.61304, 0.05176, 0] },
    { url: rays4, disc: [0.61194, 0.05127, 0.21] },
  ],
  glow: [
    { url: glow2, disc: [0.59985, 0.06738, 0] },
    { url: glow4, disc: [0.59998, 0.06689, 0.21] },
  ],
}

/** Only the visible sky occupies GPU memory. A second decoded source is
 * retained for before/after in the lighting editor. A slow old request
 * can never overwrite the selected panorama after switching courses. */
export class Skybox {
  readonly uniforms = {
    ngSky: { value: null as T.Texture | null },
    ngCapture: { value: new T.Vector3() },
  }
  private closed = false
  private desired?: Capture
  private recent = new Map<Capture, Promise<T.Texture>>()
  constructor(private loader: T.TextureLoader) {}
  private async get(source: Capture) {
    const cached = this.recent.get(source)
    if (cached) return cached
    const task = this.loader
      .loadAsync(source.url)
      .then((map) => {
        map.name = source.url
        map.userData.shared = true
        map.wrapS = T.RepeatWrapping
        map.colorSpace = T.NoColorSpace
        if (this.closed) map.dispose()
        return map
      })
      .catch((e) => {
        this.recent.delete(source)
        throw e
      })
    this.recent.set(source, task)
    return task
  }
  private bind(source: Capture, map: T.Texture) {
    if (this.closed) return
    this.desired = source
    const old = this.uniforms.ngSky.value
    if (old && old !== map) old.dispose()
    for (const entry of this.recent.keys()) {
      if (entry !== source && entry.url !== old?.name) this.recent.delete(entry)
    }
    this.uniforms.ngSky.value = map
    if (map !== old) map.needsUpdate = true
    this.uniforms.ngCapture.value.set(...source.disc)
  }
  async prepare(place: Place, selection?: Panorama, high = false) {
    const source = captures[skyFor(place, selection)][high ? 1 : 0]
    const map = await this.get(source)
    return () => this.bind(source, map)
  }
  preview(c: Conditions, high: boolean) {
    const source = captures[skyFor(c.place, c.sky?.panorama)][high ? 1 : 0]
    if (this.desired === source) return
    this.desired = source
    void this.get(source).then(
      (map) => {
        if (source === this.desired) this.bind(source, map)
      },
      () => {
        /* Retain the last working sky if the optional preview goes offline. */
      },
    )
  }
  dispose() {
    this.closed = true
    this.uniforms.ngSky.value?.dispose()
    this.uniforms.ngSky.value = null
    this.recent.clear()
  }
}
