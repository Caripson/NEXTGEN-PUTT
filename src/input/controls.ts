import { clamp } from '../course/model'
import { gripEdges } from './edges'
import { BallPull, powerAt, type Handle } from './pull'
import { swingAt } from './pendulum'
export type ControlStyle = 'pull' | 'swing' | 'set'
export interface Listener {
  canHit: () => boolean
  stance: () => number
  hit: (power: number, angle?: number) => void
  adjust: (dx: number, dy: number, pinch: number, view: boolean) => void
  outside: () => void
  reset: () => void
  cycle: () => void
  suspend: () => void
  resize: () => void
  changed: () => void
  mode: () => ControlStyle
  preset: () => number
  setPreset: (value: number) => void
  nudge: (degrees: number) => void
}
export class Charge {
  source: number | 'space' | 'keys' | null = null
  y0 = 0
  power = 0
  pull?: BallPull
  private held = 0
  private trim = 0
  private elapsed = 0
  private timed = false
  get swing() {
    return this.timed && this.effective ? swingAt(this.elapsed, this.effective) : undefined
  }
  get turn() {
    return (this.pull?.angle ?? this.trim) + (this.swing?.degrees ?? 0)
  }
  get keyboard() {
    return this.source === 'keys' || this.source === 'space'
  }
  steer(degrees: number) {
    if (this.keyboard) this.trim += degrees
  }
  select(units: number, timed = false) {
    if (this.source === null) this.begin('keys', 0, timed)
    if (this.source === 'keys') {
      this.power = clamp(Math.round(units), 0, 1000) / 1000
      if (!this.power) this.elapsed = 0
    }
  }
  get active() {
    return this.source !== null
  }
  begin(source: number | 'space' | 'keys', y = 0, timed = false) {
    if (this.active) return false
    this.source = source
    this.elapsed = 0
    this.timed = timed
    this.trim = 0
    this.y0 = y
    this.power = 0
    this.held = 0
    return true
  }
  drag(id: number, y: number, length: number, x = 0) {
    if (this.source !== id) return
    this.power = this.pull ? this.pull.move(x, y) : powerAt(y - this.y0, length)
    if (!this.effective) this.elapsed = 0
  }
  tick(dt: number) {
    // Advance only on painted frames. Do not skip a complete target after
    // a slow frame, and never resample time in the pointer-up handler.
    if (this.timed && this.effective) this.elapsed += clamp(dt, 0, 0.065)
    if (this.source === 'space') {
      this.held += dt
      this.power = clamp(this.held / 1.82, 0, 1) ** 1.37
    }
  }
  /** The HUD and the release must agree at the edge of the cancellation zone. */
  get effective() {
    return this.source === 'keys' || this.power >= 0.01 ? this.power : 0
  }
  release(source: number | 'space' | 'keys') {
    if (this.source !== source) return 0
    const p = this.effective
    this.cancel()
    return p
  }
  cancel() {
    this.timed = false
    this.elapsed = 0
    this.trim = 0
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
  get ballPosition() {
    return this.handle
  }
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
  private stepSize = 0.2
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
    const grip = target?.closest('[data-ball-pull]')
    const onCourse = !!grip || e.target === this.canvas
    if (!this.pointers.size) this.blocked = false
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, surface: onCourse })
    if (this.pointers.size > 1 || this.charge.active) {
      this.blocked = true
      this.charge.cancel()
      this.notify.changed()
    }
    if (!onCourse) return
    if (e.button !== 0 && e.button !== 2) return
    e.preventDefault()
    const control = this.canvas
    try {
      control.setPointerCapture(e.pointerId)
    } catch {
      this.cancel()
      return
    }
    if (this.blocked || this.notify.mode() === 'set' || e.button !== 0 || e.shiftKey) return
    if (grip && this.handle) {
      this.charge.begin(e.pointerId, e.clientY, this.notify.mode() === 'swing')
      // Geometry belongs to the last displayed camera, but its arrow may
      // still show a just-cancelled preview. Always measure the new gesture
      // against the committed stance, including two starts in a single frame.
      const basis = this.handle.basis
      this.charge.pull = new BallPull(
        {
          ...this.handle,
          basis: basis && { ...basis, yaw: this.notify.stance() },
          insets: gripEdges(grip),
        },
        { x: e.clientX, y: e.clientY },
      )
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
      this.charge.drag(e.pointerId, y, this.charge.pull?.reach ?? 1, x)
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
    if (was) this.charge.drag(e.pointerId, e.clientY, this.charge.pull?.reach ?? 1, e.clientX)
    this.pointers.delete(e.pointerId)
    const angle = this.charge.turn
    const power = this.charge.release(e.pointerId)
    if (was) this.notify.changed()
    if (power && !this.blocked && this.notify.canHit()) this.notify.hit(power, angle)
  }
  private lost = (e: PointerEvent) => {
    if (this.charge.source === e.pointerId || this.pointers.has(e.pointerId)) this.cancel()
  }
  private aim(delta: number) {
    if (this.charge.keyboard) {
      this.charge.steer(delta)
      this.notify.changed()
    } else this.notify.nudge(delta)
  }
  private releaseKey(source: 'space' | 'keys') {
    const angle = this.charge.turn
    const power = this.charge.release(source)
    this.keys.clear()
    this.notify.changed()
    if (power && this.notify.canHit()) this.notify.hit(power, angle)
  }
  private keyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.target instanceof Element && e.target.closest('dialog[open]')) return
    if (e.code === 'Escape') {
      e.preventDefault()
      if (this.charge.active) this.cancel()
      else if (!e.repeat) this.notify.outside()
      return
    }
    if (!this.notify.canHit() || !(e.target instanceof HTMLElement)) return
    if (e.code === 'Tab' && this.charge.active) this.cancel()
    if (e.target.closest('input,textarea,select,[contenteditable=true],dialog[open]')) return
    if (typeof this.charge.source === 'number' || this.pointers.size) return
    const code = e.code
    const enter = code === 'Enter' || code === 'NumpadEnter'
    const space = code === 'Space'
    const preset = this.notify.mode() === 'set'
    if (
      (enter || space) &&
      e.target.closest('button,a') &&
      e.target.matches(':focus-visible') &&
      !this.charge.keyboard
    )
      return
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault()
      if (e.repeat) return
      e.target.blur()
      this.keys.add(code)
      this.heldTime = 0
      this.stepSize = e.shiftKey ? 0.05 : 0.2
      this.aim(code === 'ArrowLeft' ? -this.stepSize : this.stepSize)
      return
    }
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code)
    const powerKey = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(code)
    if (digit || powerKey) {
      e.preventDefault()
      if (this.charge.source === 'space') return
      e.target.blur()
      const current = Math.round((preset ? this.notify.preset() : this.charge.power) * 1000)
      const delta = code.startsWith('Page') ? 100 : e.shiftKey ? 1 : 10
      const value = digit
        ? (Number(digit[1]) || 10) * 100
        : code === 'Home'
          ? 0
          : code === 'End'
            ? 1000
            : current + (code.endsWith('Up') ? delta : -delta)
      if (preset) this.notify.setPreset(value)
      else this.charge.select(value, this.notify.mode() === 'swing')
      this.notify.changed()
      return
    }
    if (space || enter) {
      e.preventDefault()
      if (e.repeat) return
      if (preset) this.notify.hit(this.notify.preset())
      else if (this.charge.source === 'keys') this.releaseKey('keys')
      else if (space && !this.charge.active) {
        this.charge.begin('space', 0, this.notify.mode() === 'swing')
        this.notify.changed()
      }
      return
    }
    if (this.charge.active) return
    if (code === 'KeyC' || code === 'KeyR') {
      e.preventDefault()
      if (!e.repeat) {
        if (code === 'KeyR') this.notify.reset()
        else this.notify.cycle()
      }
    }
    if (
      ['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', 'KeyQ', 'KeyE', 'KeyW', 'KeyS'].includes(code)
    ) {
      e.preventDefault()
      const dz =
        code === 'Equal' || code === 'NumpadAdd'
          ? 1.1
          : code === 'Minus' || code === 'NumpadSubtract'
            ? 1 / 1.1
            : 1
      this.notify.adjust(
        code === 'KeyQ' ? 10 : code === 'KeyE' ? -10 : 0,
        code === 'KeyW' ? 10 : code === 'KeyS' ? -10 : 0,
        dz,
        true,
      )
    }
  }
  private keyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
    if (e.code === 'Space' && this.charge.source === 'space') {
      e.preventDefault()
      this.releaseKey('space')
    }
  }
  tick(dt: number) {
    if (!this.notify.canHit()) return
    this.charge.tick(dt)
    if (this.charge.source === 'space' || this.charge.swing) this.notify.changed()
    if ((!this.charge.active || this.charge.keyboard) && this.keys.size) {
      this.heldTime += dt
      const d = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'))
      if (this.heldTime > 0.17) this.aim(d * dt * this.stepSize * Math.min(420, this.heldTime * 280))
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
