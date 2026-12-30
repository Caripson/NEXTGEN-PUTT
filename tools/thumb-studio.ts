/** Use a product camera during development, no extra WebGL contexts during play. */
import * as T from 'three'
import { compile, R } from '../src/course/geometry'
import { defaults, part } from '../src/course/model'
import { examples, type Example } from '../src/editor/sets'
import { defaultsFor, groupOf, toolOf, type Tool } from '../src/editor/palette'
import { DECOR_LAYER, WORLD_LAYER } from '../src/render/types'
import { track } from '../src/render/track'
import { Materials } from '../src/render/surfaces/library'
import { finishTree } from '../src/render/surfaces/finish'
import { disposeTree } from '../src/render/art'
import { ballMesh, classic } from '../src/render/ball'
import { windAt } from '../src/simulation/world'

export async function thumbnails(sets: boolean, ids: readonly (Example | Tool)[]) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(480, 320)
  const small = document.createElement('canvas')
  small.width = 240
  small.height = 160
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  const scene = new T.Scene()
  const env = defaults()
  const maps = new Materials()
  // Prepare clears plants belonging to previous holes. Load the full catalogue afterwards.
  const ready = await maps.prepare('krabi', () => {})
  ready()
  await Promise.all(
    (['spruce', 'spray', 'marram', 'sakura', 'frond', 'bougainvillea'] as const).map((s) =>
      maps.loadSheet(s),
    ),
  )
  await maps.glass()
  const light = new T.DirectionalLight('#fff2d6', 2.48)
  light.position.set(-5, 8, 2)
  const rim = new T.DirectionalLight('#ffecbe', 2.67)
  rim.position.set(3, 3, -7)
  maps.uniforms.ngSun.value.copy(light.position).normalize()
  maps.uniforms.ngDisc.value.set(0, 0, -1)
  scene.add(light, rim, new T.HemisphereLight('#f0fbff', '#f4bd96', 1.85))
  const output: Record<string, string> = {}
  const camera = new T.OrthographicCamera(-1.5, 1.5, 1, -1, 0.01, 200)
  camera.layers.enable(WORLD_LAYER)
  camera.layers.enable(DECOR_LAYER)
  for (const key of ids) {
    const group = sets ? examples[key as Example] : undefined
    const tool = group ? toolOf(group[0]) : (key as Tool)
    const piece = defaultsFor(tool)
    if (tool === 'island') {
      piece.mount = 'moss'
      piece.mounds = [{ x: -0.079, z: -0.022, height: 0.73, radius: 1.75 }]
    } else piece.mount = 'none'
    if (tool === 'rotor') piece.phase = 58
    if (tool === 'pendulum') piece.phase = 28
    const parts = group ? group.map((p) => ({ ...p, mount: 'none' as const })) : [piece]
    if (tool === 'tee' || tool === 'cup')
      parts.push({
        ...part('straight', 'mat', 0, 0.67),
        width: 1.75,
        length: 1.34,
        walls: tool === 'cup' ? 11 : 7,
      })
    if (tool === 'cup') piece.z = -0.12
    const c = compile({ id: 'mini', revision: 1, par: 1, name: 'Studio', conditions: env, parts })
    const obj = track(c, 'high', 1, maps)
    if (tool === 'tee') {
      const ball = ballMesh(classic, undefined, maps.uniforms)
      ball.scale.setScalar(3.6)
      ball.position.set(0, R * 3.6, 0)
      obj.group.add(ball)
    }
    finishTree(obj.group, maps, 'high')
    obj.update(
      {
        tick: 62,
        wind: windAt(env, 0, 120),
        // Catch the tail on its return stroke so the two fins are distinct.
        seconds: key === 'koi' ? 0.63 : 1,
        daylight: 0.53,
        detail: 'high',
        reduced: false,
      },
      false,
    )
    scene.add(obj.group)
    const bounds = new T.Box3().setFromObject(obj.group)
    const target = bounds.getCenter(new T.Vector3())
    const near =
      tool === 'island' ||
      groupOf(tool) === 'track' ||
      tool === 'inlay' ||
      tool === 'sand' ||
      tool === 'water' ||
      tool === 'wedge'
    const axis = new T.Vector3(
      tool === 'rail' ? 1.1 : tool === 'turnstile' ? 0.1 : 0.56,
      near ? 0.98 : 0.45,
      1,
    ).normalize()
    if (group)
      axis
        .set(
          0.42,
          key === 'lilyPond' || key === 'gauntlet' || key === 'slalom' || key === 'pier'
            ? 1.31
            : near
              ? 0.72
              : 0.4,
          1,
        )
        .normalize()
    if (tool === 'koi' || tool === 'butterfly') axis.set(-0.2, 1.52, 0.65).normalize()
    if (tool === 'hill') axis.set(1, 0.42, 0.33).normalize()
    camera.position.copy(target).addScaledVector(axis, 40)
    camera.up.set(0, 1, 0)
    camera.lookAt(target)
    camera.zoom = 1.48 / Math.max(0.4, bounds.getSize(new T.Vector3()).length())
    function render() {
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      ctx.clearRect(0, 0, 240, 160)
      ctx.drawImage(renderer.domElement, 0, 0, 240, 160)
    }
    render()
    // Fit the visible silhouette, including fronds and overhangs.
    const pixels = ctx.getImageData(0, 0, 240, 160).data
    // Thin tips are translucent in the first, zoomed-out pass. Include
    // the reeds, fins, lighthouse finial and wisps of flame in the frame.
    const threshold = key === 'reeds' ? 4 : ['koi', 'tower', 'fire'].includes(key) ? 18 : 104
    let minX = 240,
      minY = 160,
      maxX = 0,
      maxY = 0
    for (let i = 3; i < pixels.length; i += 4)
      if (pixels[i] > threshold) {
        const x = (i >> 2) % 240,
          y = Math.floor(i / 960)
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    if (minX >= maxX || minY >= maxY) throw Error('Missing pixels for ' + tool)
    camera.translateX(((maxX + minX + 1) / 2 - 120) / 80 / camera.zoom)
    camera.translateY((80 - (maxY + minY + 1) / 2) / 80 / camera.zoom)
    camera.zoom *= Math.min(216 / (maxX + 1 - minX), 148 / (maxY + 1 - minY))
    render()
    output[key] = small.toDataURL('image/webp', 0.9)
    obj.plan.ngContact.value.dispose()
    disposeTree(obj.group)
  }
  maps.dispose()
  renderer.dispose()
  return output
}
