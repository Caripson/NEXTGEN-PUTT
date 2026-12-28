import { clamp } from '../course/model'
import { gripEdges } from './edges'
import { BallPull, powerAt, type Handle } from './pull'
export type ControlStyle = 'pull' | 'set'
export interface Listener {
  canHit: () => boolean
  hit: (power: number, angle?: number) => void
  adjust: (dx: number, dy: number, pinch: number, view: boolean) => void
  outside: () => void
  reset: () => void
  cycle: () => void
  suspend: () => void
  resize: () => void
  changed: () => void
  speed: () => number
  mode: () => ControlStyle
}
export class Charge {
  source: number | 'space' | null = null
  y0 = 0
  power = 0
  pull?: BallPull
  private held = 0
  get active() {
    return this.source !== null
  }
  begin(source: number | 'space', y = 0) {
    if (this.active) return false
    this.source = source
    this.y0 = y
    this.power = 0
    this.held = 0
    return true
  }
  drag(id: number, y: number, length: number, x = 0) {
    if (this.source !== id) return
    this.power = this.pull ? this.pull.move(x, y) : powerAt(y - this.y0, length)
  }
  tick(dt: number) {
    if (this.source === 'space') {
      this.held += dt
      this.power = clamp(this.held / 1.82, 0, 1) ** 1.37
    }
  }
  /** The HUD and the release must agree at the edge of the cancellation zone. */
  get effective() {
    return this.power >= 0.01 ? this.power : 0
  }
  release(source: number | 'space') {
    if (this.source !== source) return 0
    const p = this.effective
    this.cancel()
    return p
  }
  cancel() {
    this.pull = undefined
    this.source = null
    this.power = 0
    this.held = 0
  }
}
type Finger = { x: number; y: number; surface: boolean }
export class Controls {
  readonly charge = new Charge()
  private handle?: Handle
  grip: HTMLDivElement | null = null
  placeBall(p: Handle | undefined) {
    const el = this.grip
    if (!el) return
    const last = this.handle
    this.handle = p
    if (!p) {
      el.hidden = true
      return
    }
    if (
      el.hidden ||
      !last ||
      Math.abs(last.back.x - p.back.x) + Math.abs(last.back.y - p.back.y) > 1e-6
    ) {
      // The HUD shows the shot in screen space, including in an orbit view.
      // BallPull retains the original handle so this cannot steer itself.
      el.style.setProperty('--shot-heading', Math.atan2(-p.back.x, p.back.y) + 'rad')
    }
    if (
      !el.hidden &&
      last &&
      Math.abs(last.x - p.x) + Math.abs(last.y - p.y) + Math.abs(last.radius - p.radius) < 0.02
    )
      return
    el.hidden = false
    const size = Math.max(66, p.radius * 2 + 20)
    el.style.transform = 'translate3d(' + (p.x - size / 2) + 'px, ' + (p.y - size / 2) + 'px, 0)'
    el.style.width = el.style.height = size + 'px'
    el.style.setProperty('--ball-ring', Math.max(21, p.radius + 6) + 'px')
  }
  private pointers = new Map<number, Finger>()
  private keys = new Set<string>()
  private stop = new AbortController()
  private blocked = false
  private span = 160
  private heldTime = 0
  private notify: Listener
  constructor(
    private canvas: HTMLCanvasElement,
    handler: Listener,
  ) {
    this.notify = handler
    const signal = this.stop.signal
    window.addEventListener('pointerdown', this.down, { signal, capture: true })
    window.addEventListener('pointermove', this.move, { signal, passive: false })
    window.addEventListener('pointerup', this.up, { signal })
    window.addEventListener('pointercancel', this.cancel, { signal })
    window.addEventListener('lostpointercapture', this.lost, { signal, capture: true })
    window.addEventListener('keydown', this.keyDown, { signal })
    window.addEventListener('keyup', this.keyUp, { signal })
    window.addEventListener('blur', this.background, { signal })
    window.addEventListener('pagehide', this.background, { signal })
    window.addEventListener('orientationchange', this.resize, { signal })
    window.addEventListener('resize', this.resize, { signal })
    document.addEventListener('visibilitychange', this.visibility, { signal })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    window.addEventListener(
      'wheel',
      (e) => {
        if (
          e.target !== this.canvas &&
          !(e.target instanceof Element && e.target.closest('[data-ball-pull]'))
        )
          return
        if (!handler.canHit() || this.charge.active) return
        e.preventDefault()
        handler.adjust(0, 0, Math.exp(-e.deltaY * 0.0012), true)
      },
      { signal, passive: false },
    )
  }
  private down = (e: PointerEvent) => {
    if (!this.notify.canHit()) return
    const target = e.target instanceof Element ? e.target : null
    const power = target?.closest<HTMLElement>('[data-pull]')
    const grip = target?.closest('[data-ball-pull]')
    const onCourse = !!grip || e.target === this.canvas
    if (!this.pointers.size) this.blocked = false
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, surface: onCourse })
    if (this.pointers.size > 1 || this.charge.active) {
      this.blocked = true
      this.charge.cancel()
      this.notify.changed()
    }
    if (!power && !onCourse) return
    if (e.button !== 0 && e.button !== 2) return
    e.preventDefault()
    const control = power ?? this.canvas
    try {
      control.setPointerCapture(e.pointerId)
    } catch {
      this.cancel()
      return
    }
    if (this.blocked || this.notify.mode() !== 'pull' || e.button !== 0 || e.shiftKey) return
    if (grip && this.handle) {
      this.charge.begin(e.pointerId, e.clientY)
      this.charge.pull = new BallPull(
        { ...this.handle, insets: gripEdges(grip) },
        { x: e.clientX, y: e.clientY },
        { touch: e.pointerType === 'touch', sensitivity: this.notify.speed() },
      )
    } else if (power) {
      this.span = power.getBoundingClientRect().height - 48
      this.charge.begin(e.pointerId, e.clientY)
    } else return
    this.notify.changed()
  }
  private move = (e: PointerEvent) => {
    const finger = this.pointers.get(e.pointerId)
    if (!finger || !this.notify.canHit()) return
    const x = e.clientX,
      y = e.clientY
    const dx = x - finger.x,
      dy = y - finger.y
    if (this.charge.source === e.pointerId) {
      this.charge.drag(e.pointerId, y, this.span, x)
      this.notify.changed()
    } else if (!this.charge.active && finger.surface) {
      const other = [...this.pointers.values()].find((v) => v !== finger)
      if (other) {
        const prev = Math.hypot(finger.x - other.x, finger.y - other.y)
        const cur = Math.hypot(x - other.x, y - other.y)
        this.notify.adjust(dx * 0.56, dy * 0.56, prev > 12 ? clamp(cur / prev, 0.83, 1.21) : 1, true)
      } else if (!this.blocked) this.notify.adjust(dx, dy, 1, e.buttons === 2 || e.shiftKey)
    }
    if (finger.surface || this.charge.active) e.preventDefault()
    finger.x = x
    finger.y = y
  }
  private up = (e: PointerEvent) => {
    const was = this.charge.source === e.pointerId
    if (was) this.charge.drag(e.pointerId, e.clientY, this.span, e.clientX)
    this.pointers.delete(e.pointerId)
    const angle = this.charge.pull?.angle ?? 0
    const power = this.charge.release(e.pointerId)
    if (was) this.notify.changed()
    if (power && !this.blocked && this.notify.canHit()) this.notify.hit(power, angle)
  }
  private lost = (e: PointerEvent) => {
    if (this.charge.source === e.pointerId || this.pointers.has(e.pointerId)) this.cancel()
  }
  private keyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      e.preventDefault()
      if (this.charge.active) this.cancel()
      else if (!e.repeat) this.notify.outside()
      return
    }
    if (!this.notify.canHit() || e.altKey || e.ctrlKey || e.metaKey) return
    if ((e.target as HTMLElement).matches('input,textarea,select,[contenteditable=true]')) return
    if (
      e.code === 'Space' &&
      (e.target as HTMLElement).closest('button') &&
      (e.target as HTMLElement).matches(':focus-visible')
    )
      return
    if (['ArrowLeft', 'ArrowRight', 'Space', 'KeyC', 'KeyR'].includes(e.code)) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Space' && !this.pointers.size && this.notify.mode() === 'pull') {
      this.charge.begin('space')
      this.notify.changed()
    } else if (!this.charge.active) {
      if (e.code === 'KeyR') this.notify.reset()
      if (e.code === 'KeyC') this.notify.cycle()
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        this.keys.add(e.code)
        this.heldTime = 0
        this.notify.adjust(e.code === 'ArrowLeft' ? -1 : 1, 0, 1, false)
      }
    }
  }
  private keyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
    if (e.code === 'Space' && this.charge.source === 'space') {
      e.preventDefault()
      const power = this.charge.release('space')
      this.notify.changed()
      if (power && this.notify.canHit()) this.notify.hit(power)
    }
  }
  tick(dt: number) {
    if (!this.notify.canHit()) return
    this.charge.tick(dt)
    if (this.charge.source === 'space') this.notify.changed()
    if (!this.charge.active && this.keys.size) {
      this.heldTime += dt
      const d = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'))
      if (this.heldTime > 0.13)
        this.notify.adjust(d * dt * Math.min(360, this.heldTime * 280), 0, 1, false)
    }
  }
  private background = () => {
    this.cancel()
    this.notify.suspend()
  }
  private visibility = () => {
    if (document.hidden) this.background()
  }
  private resize = () => {
    this.cancel()
    this.notify.resize()
  }
  cancel = () => {
    this.charge.cancel()
    this.blocked = true
    this.pointers.clear()
    this.keys.clear()
    this.notify.changed()
  }
  dispose() {
    this.stop.abort()
  }
}
