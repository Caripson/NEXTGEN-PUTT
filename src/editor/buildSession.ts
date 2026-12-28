import type { Course } from '../course/geometry'
import { newId, clamp, type Point } from '../course/model'
import { generate, recipe, type Recipe } from './quickBuild'
import { compose, type Composition } from '../render/composition'
import { midPoint, studioAngle, baseFov, type CameraState } from '../render/camera'

/** One preview lives outside the library until the author chooses to keep it.
 * Menus, test matches and exported files then use the normal Draft path. */
export class BuildSession {
  readonly id = newId()
  choice = recipe()
  layout: ReturnType<typeof generate>
  step = 0
  progress = 1
  confirmLeave = false
  touched = false
  angle = 26
  tilt = -0.16
  zoom = 1
  mode: 'inspect' | 'top' | 'shot' = 'inspect'
  private area?: { x: number; y: number; width: number; height: number }
  private frame?: Composition
  private auto = true
  constructor(name: string) {
    this.layout = generate(this.choice, name, this.id)
  }
  update(patch: Partial<Recipe>) {
    this.touched = true
    const next = { ...this.choice, ...patch }
    const preview = generate(next, this.layout.hole.name, this.id)
    if (patch.mirror !== undefined && this.choice.mirror !== next.mirror) this.angle = -this.angle
    if (patch.layout !== undefined && patch.layout !== this.choice.layout) this.reset()
    this.layout = preview
    this.choice = next
    this.frame = undefined
  }
  reset() {
    this.zoom = 1
    this.tilt = -0.16
    this.angle = this.choice.mirror ? -26 : 26
    this.auto = true
    this.mode = 'inspect'
    this.frame = undefined
  }
  rotate(dx: number, dy: number) {
    if (this.mode === 'top') this.mode = 'inspect'
    this.auto = false
    this.angle += dx * 0.36
    this.tilt = clamp(
      this.tilt + dy * 0.005,
      this.mode === 'shot' ? -0.32 : -0.57,
      this.mode === 'shot' ? 0.48 : 0.68,
    )
    this.frame = undefined
  }
  magnify(factor: number) {
    this.zoom = clamp(this.zoom * factor, 0.64, 2.7)
  }
  viewport(bounds: DOMRect) {
    this.area = bounds
    this.frame = undefined
  }
  view(c: Course, ball: Point, seconds: number): CameraState {
    const w = innerWidth,
      h = innerHeight
    const a = this.area ?? { x: 0, y: 0, width: w, height: h }
    const dx = 0.5 - (a.x + a.width / 2) / w,
      dy = 0.5 - (a.y + a.height / 2) / h
    const shot = this.mode === 'shot',
      plan = this.mode === 'top'
    const pitch = plan ? 0.699 : this.tilt
    const focus = shot ? ball : midPoint(c)
    if (!shot && !this.frame) {
      this.frame = compose(
        c,
        focus,
        studioAngle(true, pitch),
        baseFov(w, h),
        { width: w, height: h },
        a,
        plan ? 0 : this.auto ? (this.choice.mirror ? -26 : 26) : this.angle,
        !plan && this.auto,
      )
      this.angle = this.frame.angle
    }
    return {
      mode: shot ? 'shot' : 'inspect',
      yaw: this.angle,
      pitch,
      seconds,
      focus,
      range: this.frame ? this.frame.distance / this.zoom : undefined,
      zoom: this.zoom,
      locked: false,
      reduced: true,
      offsetX: dx + (this.frame?.x ?? 0),
      offsetY: dy + (shot ? (0.035 * a.height) / h : (this.frame?.y ?? 0)),
      shotHeight: shot ? clamp(a.height / h, 0.18, 1) : undefined,
    }
  }
}
