import { compile } from '../src/course/geometry'
import type { Hole, TourPlace } from '../src/course/model'
import { startBall } from '../src/simulation/physics'
import { playableArea, type HudGeometry } from '../src/render/framing'
import { Rig, midPoint } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { original } from './helpers'

type Overlay = { left: number; right: number; top: number; bottom: number; group: string }

/** Project both markers with a settled gameplay camera. A lateral objective
 * outside the low camera needs a direction cue. Both inspection cameras must
 * show both markers directly. Test three extra CSS pixels around the controls. */
export function obstructed(
  source: TourPlace | Hole,
  mode: 'shot' | 'overview' | 'top',
  hud: HudGeometry,
  liveOverlays?: Overlay[],
) {
  const { width, height } = hud
  const issues: string[] = []
  const id = typeof source === 'string' ? source : source.name
  const c = compile(typeof source === 'string' ? original(source) : source),
    rig = new Rig(),
    ball = startBall(c)
  const focus = mode === 'shot' ? ball : midPoint(c)
  const yaw = mode === 'shot' ? c.tee.yaw : mode === 'overview' ? 19 : 0
  const area = playableArea(hud)
  rig.update(
    c,
    { focus, mode, yaw, area, pitch: 0, zoom: 1, locked: false, reduced: false, seconds: 0 },
    1 / 60,
    width,
    height,
  )
  const boxes = [...hud.boxes, ...(liveOverlays ?? [])]
  for (const [name, q] of [
    ['cup', c.cup],
    ['ball', ball],
  ] as const) {
    const p = v3(q).project(rig.camera)
    const x = ((p.x + 1) * width) / 2,
      y = ((1 - p.y) * height) / 2
    const context = `${id} ${mode} ${name} (${Math.round(x)}, ${Math.round(y)})`
    if (Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1 || p.z < 0 || p.z >= 1) {
      const indicated =
        mode === 'shot' &&
        name === 'cup' &&
        rig.cupSide(c, ball, yaw) !== 0 &&
        (!liveOverlays || liveOverlays.some((b) => b.group.includes('pin-hint')))
      if (!indicated) issues.push(context + ' out of frame')
      continue
    }
    for (const b of boxes) {
      if (x >= b.left - 3 && x <= b.right + 3 && y >= b.top - 3 && y <= b.bottom + 3)
        issues.push(context + ' covered by ' + b.group)
    }
  }
  return issues
}
