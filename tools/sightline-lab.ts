/** WebGL test scene. Run through tools/sightlines.ts, outside the game. */
import * as T from 'three'
import { defaults, point } from '../src/course/model'
import { windAt } from '../src/simulation/world'
import { WeatherField } from '../src/render/weather'
import { WATER_LAYER } from '../src/render/types'
import { disposeTree } from '../src/render/art'

export function probe() {
  const size = 384
  const scene = new T.Scene()
  const sky = new T.Group()
  scene.add(sky)
  const field = new WeatherField(sky)
  const renderer = new T.WebGLRenderer({ antialias: false })
  const target = new T.WebGLRenderTarget(size, size)
  const pixel = new Uint8Array(size * size * 4)
  const camera = new T.PerspectiveCamera(14, 1, 0.01, 50)
  camera.layers.set(WATER_LAYER)
  const centre = new T.Vector3(),
    sun = new T.Vector3(0, 0, 1)
  renderer.setRenderTarget(target)
  const captures = []
  try {
    for (const type of ['kyoto', 'rain', 'snow', 'fireflies', 'petals'] as const) {
      const env = {
        ...defaults(),
        place: 'kyoto' as const,
        wind: 0,
        weather: type === 'kyoto' ? ('clear' as const) : type,
      }
      field.set(env)
      const mesh = sky.children[0] as T.Mesh<T.InstancedBufferGeometry>
      // One seed at t=0, centred on the optical axis. This vertical fraction
      // gives the same height for a hovering firefly as a falling particle.
      const seedY = 0.39 / (9 - 1.77)
      const y = 9 * seedY
      const seed = mesh.geometry.getAttribute('seed')
      seed.setXYZW(0, 0, seedY, 0, 0)
      seed.needsUpdate = true
      function measure(ballX: number, cupX: number, z = 4.81, reduced = false) {
        camera.position.set(0, y, z)
        field.update(
          { seconds: 0, tick: 0, wind: windAt(env, 2026, 0), daylight: 0.854, detail: 'high', reduced },
          centre,
          point(ballX, y, -2),
          point(cupX, y, -2),
          sun,
        )
        mesh.geometry.instanceCount = 1
        renderer.render(scene, camera)
        renderer.readRenderTargetPixels(target, 0, 0, size, size, pixel)
        if (renderer.getContext().isContextLost()) throw Error('WebGL context lost')
        let painted = 0
        for (let i = 0; i < pixel.length; i += 4) if (pixel[i] | pixel[i + 1] | pixel[i + 2]) painted++
        return painted
      }
      captures.push({
        type,
        free: measure(-2, 2),
        ball: measure(0, 2),
        cup: measure(-2, 0),
        near: measure(-2, 2, type === 'kyoto' || type === 'petals' ? 1.31 : 0.72),
        reduced: measure(-2, 2, 4.81, true),
      })
    }
    return captures
  } finally {
    renderer.setRenderTarget(null)
    disposeTree(sky)
    target.dispose()
    renderer.dispose()
  }
}
