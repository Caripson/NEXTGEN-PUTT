/** Offline key art. Capture the playable scene before any UI is composited. */
import { HemisphereLight } from 'three'
import { starterShapes, template, type Starter } from '../src/editor/templates'
import { midPoint } from '../src/render/camera'
import { World } from '../src/render/world'
import { fetchHole } from '../src/course/catalog'
import { compile } from '../src/course/geometry'
import {
  DEG,
  offset,
  defaults,
  flagFor,
  type Hole,
  type Place,
  type OriginalId,
  isExpedition,
  singleFlag,
} from '../src/course/model'
import { classic } from '../src/rules/styles'
import { windAt } from '../src/simulation/world'
import { startBall } from '../src/simulation/physics'
import { example, scenes, type Scene } from '../src/editor/scenes'

export type Format = 'aerial' | 'wide' | 'small' | 'card' | 'location' | 'bonus'
// Camera azimuth on a neutral starter lane, away from the editor controls.
const vistas: Record<Place, number> = {
  tylosand: -52,
  stockholm: 54,
  vik: -35,
  kinderdijk: 50,
  madeira: -47,
  wadi: -38,
  kyoto: 0,
  singapore: 65,
  krabi: 32,
  giza: 0,
  cenote: 24,
  highlands: 39,
  bagan: -12,
  waitomo: 16,
  bled: -6,
  lofoten: -14,
  tokyo: 14,
  rio: -6,
}
export function shoot() {
  const canvas = document.createElement('canvas')
  document.body.appendChild(canvas)
  canvas.style.cssText = 'display:block;width:100vw;height:100vh'
  const world = new World(canvas, 'high')
  const usual = world.rig.update.bind(world.rig)
  // Soft fill for the playing surface in small maps. The survey draws the
  // green on layer 0 after the landscape, leaving water and scenery untouched.
  const fill = new HemisphereLight(0xfff9ec, 0x86cfff, 0)
  world.scene.add(fill)
  return async function capture(id: string, format: Format, extra?: Hole) {
    const narrow = format === 'small',
      card = format === 'card',
      landscape = format === 'location'
    world.resize()
    const isExample = !!extra || scenes.includes(id as Scene)
    const isStarter = starterShapes.includes(id as Starter)
    const source =
      extra ??
      (landscape
        ? { ...template(id, 'line'), conditions: defaults(id as Place) }
        : isStarter
          ? template(id, id as Starter)
          : isExample
            ? example(id as Scene)
            : await fetchHole(id as OriginalId))
    const course = compile(source)
    const ball = startBall(course)
    const env = course.hole.conditions
    // Frame the approach through the torii in the playable shot camera.
    // Keep the map and the Studio landscape preview on their normal cameras.
    const garden = id === 'kyoto' && (format === 'wide' || narrow)
    const approach = narrow ? 23 : 35.26
    if (garden) Object.assign(ball, offset(course.cup, approach, -1.2, 0, ball.y - course.tee.y))
    await world.load(course, isExpedition(id) ? singleFlag(source) : flagFor(env.place))
    // Let exposed powder build up before taking the winter photographs.
    const seconds =
      env.weather === 'snow' ? 19 : id === 'krabi' ? 4.4 : env.place === 'tokyo' ? 2.54 : 2.9
    const aerial = format === 'aerial'
    const survey =
      aerial ||
      (card && (isStarter || !isExample)) ||
      (extra?.parts.some((p) => p.kind === 'curve' && Math.abs(p.turn ?? 0) > 140) &&
        !extra.parts.some((p) => p.kind === 'ramp'))
    // Dense foliage shades the Kyoto deck. Lift the small map enough
    // to show the two routes even at thumbnail size.
    fill.intensity = Math.max(0, (id === 'kyoto' ? 1.16 : 0.84) - env.daylight) * 3.42
    fill.visible = !!survey && !extra && fill.intensity > 0
    const frame = {
      time: {
        tick: seconds * 120,
        seconds,
        wind: windAt(env, 7, seconds * 120),
        daylight: env.daylight,
        reduced: false,
      },
      view: {
        mode: garden
          ? ('shot' as const)
          : aerial
            ? ('top' as const)
            : survey && !extra
              ? ('preview' as const)
              : ('menu' as const),
        yaw: garden ? approach : 0,
        zoom: garden ? 0.5 : 1,
        pitch: 0,
        focus: ball,
        locked: false,
        reduced: false,
        seconds,
      },
      style: classic,
      ghosts: [],
      ball,
      guide: 'off' as const,
      aim: 0,
    }
    const compact = narrow || isExample || isExpedition(id)
    world.camera.clearViewOffset()
    world.rig.reset()
    world.rig.update = (c, v, delta, w, h) => {
      if (garden) return usual(c, v, delta, w, h)
      if (aerial) {
        const { minX, maxX, minZ, maxZ } = c.bounds
        const yaw = maxZ - minZ > maxX - minX ? -90 : 0
        return usual(c, { ...v, mode: 'top', yaw, focus: midPoint(c), zoom: 1.04 }, delta, w, h)
      }
      if (survey) {
        const yaw = extra
          ? -22
          : id === 'u'
            ? -86
            : id === 'bend'
              ? -34
              : id === 'line'
                ? -64
                : id === 'jump'
                  ? -57
                  : -35
        return usual(
          c,
          { ...v, mode: 'overview', yaw, pitch: -0.13, focus: midPoint(c), zoom: 1.074 },
          delta,
          w,
          h,
        )
      }
      const focus = usual(c, v, delta, w, h)
      const cam = world.camera
      const hero = id === 'krabi'
      let yaw = course.tee.yaw + (compact ? (hero ? 4 : 0) : hero ? 10.4 : 7.3)
      if (landscape) yaw = vistas[id as Place]
      const d = landscape
        ? 0.41
        : hero
          ? compact
            ? 1.06
            : 0.832
          : isExample
            ? 2.36
            : compact
              ? 1.78
              : 1.55
      const height = landscape
        ? 1.51
        : isExpedition(id)
          ? 0.661
          : hero
            ? compact
              ? 0.416
              : 0.281
            : isExample
              ? 0.831
              : 0.594
      const eye = offset(ball, yaw, -d, 0, height)
      const pitch = landscape
        ? id === 'rio'
          ? -13
          : id === 'bagan' || id === 'tokyo'
            ? -6.5
            : id === 'waitomo'
              ? -9
              : id === 'bled' || id === 'lofoten'
                ? -3
                : id === 'cenote'
                  ? -2
                  : id === 'giza'
                    ? -6
                    : 0.83
        : isExpedition(id)
          ? id === 'aurora-pass' || id === 'sun-vault' || id === 'sugarloaf' || id === 'neon-cascade'
            ? 1.81
            : id === 'crown-keep'
              ? 3.32
              : 5.1
          : hero
            ? compact
              ? 7.1
              : 5.7
            : compact
              ? 8.3
              : 9.1
      const aim = offset(eye, yaw, 5, 0, -5 * Math.tan(pitch * DEG))
      cam.position.set(eye.x, eye.y, eye.z)
      cam.lookAt(aim.x, aim.y, aim.z)
      cam.fov = landscape ? 62 : compact ? 55 : 48
      cam.setViewOffset(
        w,
        h,
        landscape || compact ? 0 : -w * 0.17,
        hero && !compact && !landscape ? h * 0.007 : 0,
        w,
        h,
      )
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      return focus
    }
    for (let i = 0; i < 3; i++) {
      await new Promise(requestAnimationFrame)
      world.draw(frame, 0.016)
    }
    // A driver reset may arrive on the next event loop turn. Check the actual frame
    // before handing any pixels to the encoder, even if the console is still quiet.
    const gl = world.renderer.getContext()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 16
    const ctx = sample.getContext('2d')!
    ctx.drawImage(canvas, 0, 0, 16, 16)
    const { data } = ctx.getImageData(0, 0, 16, 16)
    const light = []
    for (let i = 0; i < data.length; i += 4) light.push(data[i] + data[i + 1] + data[i + 2])
    if (gl.isContextLost() || Math.max(...light) - Math.min(...light) < 40)
      throw Error('Empty frame for ' + id + ' ' + format)
    return canvas.toDataURL('image/png')
  }
}
