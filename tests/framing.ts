import type { Page } from '@playwright/test'
import { readHud } from '../src/ui/hudLayout'
import { compile, CUP, R, type Course } from '../src/course/geometry'
import { originalIds, type Hole, type OriginalId } from '../src/course/model'
import { startBall } from '../src/simulation/physics'
import { playableArea, type HudGeometry } from '../src/render/framing'
import { Rig, midPoint } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { original } from './helpers'

// The layout sweeps project thousands of views of each fixed original.
// Never cache an imported or edited hole by name.
const originals = new Map<OriginalId, Course>()
function geometry(source: OriginalId | Hole) {
  if (typeof source !== 'string') return compile(source)
  let c = originals.get(source)
  if (!c) {
    c = compile(original(source))
    originals.set(source, c)
  }
  return c
}

type Overlay = { left: number; right: number; top: number; bottom: number; group: string }

/** Project both markers with a settled gameplay camera. A lateral objective
 * outside the low camera needs a direction cue. Both inspection cameras must
 * show both markers directly. Test three extra CSS pixels around the controls. */
export function obstructed(
  source: OriginalId | Hole,
  mode: 'shot' | 'overview' | 'top',
  hud: HudGeometry,
  liveOverlays?: Overlay[],
) {
  const { width, height } = hud
  const issues: string[] = []
  const id = typeof source === 'string' ? source : source.name
  const c = geometry(source),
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
    // The projected centre may be clear while the lower edge of the ball is hidden.
    // The outermost tangent bounds the whole sphere, also away from the optical axis.
    const view = v3(q).applyMatrix4(rig.camera.matrixWorldInverse)
    const angle = Math.atan2(Math.hypot(view.x, view.y), -view.z)
    const tangent = Math.asin((name === 'ball' ? R : CUP) / view.length())
    const projected =
      (height / 2) *
      rig.camera.projectionMatrix.elements[5] *
      (Math.tan(angle + tangent) - Math.tan(angle))
    // Allow room for the rings drawn in the inspection cameras as well.
    const radius =
      mode === 'shot'
        ? projected
        : Math.max(projected, ((name === 'ball' ? 14.5 : 12.5) * view.length()) / -view.z)
    for (const b of boxes) {
      const dx = Math.max(0, b.left - x, x - b.right)
      const dy = Math.max(0, b.top - y, y - b.bottom)
      if (Math.hypot(dx, dy) < radius + 3) issues.push(context + ' covered by ' + b.group)
    }
  }
  return issues
}

/** Measure the actual help bubble as well as the buttons. The bubble
 * disappears in the two inspection views, so keep it out of their layout. */
export async function tourSightlines(page: Page) {
  const hud = await page.locator('.hud').evaluate(readHud)
  const tip = await page.locator('.hud .help').boundingBox()
  if (!tip) return ['missing first-shot tip']
  const { x: left, y: top, width, height } = tip
  const right = left + width,
    bottom = top + height
  const issues: string[] = []
  const hint = page.locator('.ball-grip.learn .grip-hint')
  const arrow = (await hint.count()) ? await hint.boundingBox() : null
  if (
    arrow &&
    arrow.x < right &&
    left < arrow.x + arrow.width &&
    arrow.y < bottom &&
    top < arrow.y + arrow.height
  )
    issues.push('the pull arrow overlaps the tip')
  const shot: HudGeometry = {
    ...hud,
    boxes: [...hud.boxes, { group: 'side', left, right, top, bottom }],
  }
  for (const id of originalIds) {
    issues.push(...obstructed(id, 'shot', shot))
    issues.push(...obstructed(id, 'overview', hud))
    issues.push(...obstructed(id, 'top', hud))
  }
  return issues
}
