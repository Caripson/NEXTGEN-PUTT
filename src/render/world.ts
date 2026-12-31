import { drawSurvey } from './surfaces/survey'
import * as T from 'three'
import { type Course } from '../course/geometry'
import { sceneryBounds } from './clearance'
import { tidalPalm } from './props'
import { distance, isTrack, type Point } from '../course/model'
import { aimMarks } from './aim'
import { shows } from './particles/festival'
import { shotEffects } from './shot-effects'
import type { SnowFrame } from '../replay/snow'
import type { Motion } from '../replay/flight'
import type { WaterEntry } from '../replay/immersion'
import type { Assist } from '../input/guide'
import type { BallPull } from '../input/pull'
import type { Ball } from '../simulation/physics'
import { disposeTree, markLayer, PendingMaterials, v3 } from './art'
import { finishTree } from './surfaces/finish'
import { Lens } from './surfaces/lens'
import { ObjectShutter } from './surfaces/shutter'
import { Materials } from './surfaces/library'
import { Atmosphere } from './atmosphere'
import { avoidDualDevice, ParticleRuntime, type ParticleMode } from './particles/runtime'
import { Placement, type Preview } from './placement'
import { planGrid } from './grid'
import { AutoFrames, automaticDetail, rasterScale, Headroom, type Resolution } from './intervals'
import { golfer, type Ghost, type Style } from './ball'
import { Rig, type CameraState } from './camera'
import { track } from './track'
import {
  WORLD_LAYER,
  type Detail,
  type Designer,
  type Landscape,
  type Quality,
  type SceneTime,
} from './types'

import { FrameQueue, isolatedFrame, loadingFrame, loadWithin, softwareRenderer } from './loading'
import { environments } from './environments'

// The expensive procedural horizon depends on the lanes, elevations and
// environment. Ordinary prop edits and changing the tee do not move it.
function landscapeKey(c: Course) {
  const env = c.hole.conditions
  return JSON.stringify([
    env.place,
    env.vegetation,
    env.lights,
    env.wind,
    env.bearing,
    sceneryBounds(c),
    c.tee.y,
    c.hole.parts
      .filter(
        (p) =>
          isTrack(p) ||
          (env.place === 'krabi' && (tidalPalm(p) || p.kind === 'island')) ||
          (env.place === 'stockholm' && p.decor === 'redHouse'),
      )
      .map((p) => ({ ...p, layer: undefined, locked: undefined })),
  ])
}

export interface Frame {
  time: Omit<SceneTime, 'detail'>
  view: CameraState
  ball: Ball
  style: Style
  ghosts: Ghost[]
  guide: Assist
  aim: number
  waitingTurn?: number
  hidden?: boolean
  hidePole?: boolean
  grid?: boolean
  omit?: ReadonlySet<string>
  pull?: BallPull
  meter?: number
  motion?: Motion
  snow?: SnowFrame
  playbackRate?: number
  entry?: WaterEntry
  preview?: () => Preview | undefined
}
export class World {
  readonly renderer: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly rig = new Rig()
  private materials = new Materials()
  private lens = new Lens()
  private shutter = new ObjectShutter()
  private tracked?: T.Group
  motionBlur = true
  shafts = true
  private air?: Atmosphere
  readonly particles: ParticleRuntime
  particleMode: ParticleMode = 'auto'
  private env?: Landscape
  private designer?: Designer
  private number = 1
  private field?: ReturnType<typeof track>
  private player = golfer(this.materials.uniforms)
  private course?: Course
  private guides = aimMarks()
  private effects = shotEffects()
  private placement = new Placement()
  private pending = new PendingMaterials()
  private grid?: ReturnType<typeof planGrid>
  private serial = 0
  private w = 1
  private h = 1
  private readonly software: boolean
  private readonly singleDevice: boolean
  private readonly queue?: FrameQueue
  private restingView?: string
  private quality: Quality = 'auto'
  private resolution: Resolution = '100'
  private detail: Detail = 'medium'
  // Geometry, material variants and shadow code stay resident until a
  // loading boundary. Effects and drawing resolution can respond sooner.
  private builtDetail: Detail = 'medium'
  private dpr = 1
  private smoothTime = 16.7
  private loadMonitor = new AutoFrames()
  private headroom = new Headroom()
  private widthChanged = true
  private trail?: T.Line
  constructor(
    readonly canvas: HTMLCanvasElement,
    quality: Quality,
    resolution: Resolution = '100',
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      // Scene antialiasing lives in the offscreen pass. Avoid a second MSAA
      // allocation for the canvas that only receives the resolved frame.
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    })
    const gl = this.renderer.getContext()
    this.software = softwareRenderer(gl)
    if (this.software && 'fenceSync' in gl) this.queue = new FrameQueue(gl)
    this.singleDevice = avoidDualDevice(gl)
    this.particles = new ParticleRuntime(undefined, this.singleDevice)
    this.renderer.setClearColor(0x0b2538)
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.info.autoReset = false
    this.renderer.localClippingEnabled = true
    this.scene.add(this.player.group, this.guides.mesh, this.effects.group)
    this.configure(quality, resolution)
  }
  get camera() {
    return this.rig.camera
  }
  handle(b: Ball, aim: number) {
    return this.rig.ballHandle(b, aim, this.w, this.h, this.course)
  }
  get stats() {
    return {
      detail: this.detail,
      scale: this.renderer.getPixelRatio(),
      ms: this.smoothTime,
      skyWidth:
        (this.materials.skybox.uniforms.ngSky.value?.image as { width?: number } | undefined)?.width ??
        0,
      ...this.renderer.info.render,
    }
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight
    const newShape = this.w !== w || this.h !== h
    if (newShape || this.widthChanged) {
      this.w = w
      this.h = h
      this.widthChanged = false
      const scale = rasterScale(this.detail, this.dpr, w, h, this.resolution)
      // setPixelRatio() itself calls setSize(). Set all three values in
      // one pass to avoid allocating the old viewport at the new scale.
      if (newShape || this.renderer.getPixelRatio() !== scale)
        this.renderer.setDrawingBufferSize(w, h, scale)
      if (newShape) {
        this.rig.reset()
        this.loadMonitor.reset()
        this.headroom.reset()
      }
    }
  }
  private detailLevel(level: Detail, reloading = false) {
    if (level === 'low') this.releaseShutter()
    this.renderer.shadowMap.enabled = level !== 'low'
    this.renderer.shadowMap.autoUpdate = true
    if (level === this.detail && level === this.builtDetail) return
    this.builtDetail = this.detail = level
    this.widthChanged = true
    if (reloading || !this.course || !this.env || !this.designer) return
    const env = this.designer(this.course, this.detail)
    finishTree(env.group, this.materials, this.detail)
    markLayer(env.group, WORLD_LAYER)
    disposeTree(this.env.group)
    this.env = env
    this.scene.add(env.group)
    this.rebuild(this.course, this.number)
  }
  private lighten(level: 'medium' | 'low') {
    // Replacing the whole scene in the middle of aiming can make a
    // driver compile dozens of shaders synchronously. Lower cost in
    // place and let load() select the matching geometry for the next hole.
    if (level === 'low') {
      this.releaseShutter()
      this.renderer.shadowMap.autoUpdate = false
    }
    this.detail = level
    this.widthChanged = true
  }
  setResolution(resolution: Resolution) {
    if (resolution === this.resolution) return
    this.resolution = resolution
    // Update only the drawing buffers. Retain the course, shadow atlas,
    // HDRI, current camera pose and the automatic quality decision.
    this.widthChanged = true
    this.resize()
  }
  private autoDetail(): Detail {
    // Auto normally responds to measured frame times. There are no samples
    // before the very first frame, when software GL pays the highest cost.
    return this.software
      ? 'low'
      : automaticDetail(innerWidth, innerHeight, navigator.hardwareConcurrency)
  }
  configure(choice: Quality, resolution: Resolution = this.resolution) {
    this.resolution = resolution
    this.quality = choice
    this.lens.direct = (choice === 'auto' || choice === 'low') && this.software
    this.detailLevel(choice === 'auto' ? this.autoDetail() : choice)
    const ratio = window.devicePixelRatio || 1
    this.dpr =
      this.detail === 'high'
        ? Math.min(1.8, ratio)
        : this.detail === 'medium'
          ? Math.min(1.25, ratio)
          : Math.min(1, ratio) * 0.83
    if (choice === 'auto' && this.software) this.dpr = Math.min(this.dpr, 0.76)
    this.smoothTime = 16.7
    this.loadMonitor.reset()
    this.headroom.reset()
    this.widthChanged = true
    this.resize()
  }
  cancelLoad() {
    this.serial++
  }
  graphicsLost() {
    this.restingView = undefined
    this.queue?.clear()
    this.particles.interrupt()
  }
  private async upload(interrupted: () => boolean, report?: (n: number) => void) {
    const maps = this.materials.boundMaps
    for (const [i, map] of maps.entries()) {
      if (interrupted()) return
      this.renderer.initTexture(map)
      report?.((i + 1) / maps.length)
      await loadingFrame()
    }
  }
  async restoreGraphics(report: (n: number) => void, interrupted: () => boolean) {
    this.air?.invalidateMaps()
    this.shutter.reset()
    this.loadMonitor.reset()
    this.headroom.reset()
    if (this.quality === 'auto') {
      // Re-create smaller targets on the first frame back. Keep the
      // physics state and let Auto recover after sustained smooth play.
      this.dpr = Math.min(this.dpr, 0.76)
      this.lighten('low')
    }
    if (!this.course || interrupted()) return
    // Three re-creates the context, but all texture and program caches
    // are cold. Refill them in batches just as for a new course.
    report(0)
    await loadingFrame()
    await this.upload(interrupted, (n) => report(0.25 * n))
    if (interrupted()) return
    await this.lens.prepare(
      this.renderer,
      this.scene,
      this.camera,
      (n) => report(0.25 + 0.65 * n),
      interrupted,
    )
    await loadingFrame()
  }
  async load(course: Course, number: number, report?: (n: number) => void, duringFilm?: () => boolean) {
    const serial = ++this.serial
    if (course === this.course && number === this.number) {
      // The exact compiled preview is still on the GPU. Keep it and draw
      // the new viewpoint through the normal first-frame barrier.
      this.setTrace([])
      this.air?.clearTracks()
      this.rig.reset()
      report?.(0.9)
      return
    }
    const nextDetail =
      this.quality === 'auto' ? this.headroom.next(this.detail, this.autoDetail()) : this.detail
    report?.(0.12)
    const [design, bind] = await loadWithin(
      Promise.all([
        environments[course.hole.conditions.place].load(),
        this.materials.prepare(
          course.hole.conditions.place,
          (n) => {
            if (serial === this.serial) report?.(0.12 + 0.24 * n)
          },
          course.hole.parts,
          course.hole.conditions.sky?.panorama,
          nextDetail === 'high',
        ),
      ]),
    )
    if (serial !== this.serial) return
    if (report) {
      report(0.38)
      await loadingFrame()
      if (serial !== this.serial) return
    }
    bind()
    // Queue texture uploads before the first draw, including direct entry
    // and skipped films. A silent preview change keeps its fast path.
    if (report || duringFilm?.()) {
      await this.upload(
        () => serial !== this.serial,
        (n) => report?.(0.38 + 0.16 * n),
      )
      if (serial !== this.serial) return
    }
    if (this.quality === 'auto' && (nextDetail !== this.detail || nextDetail !== this.builtDetail))
      this.detailLevel(nextDetail, true)
    this.headroom.reset()
    this.loadMonitor.reset()
    const field = track(course, this.detail, number, this.materials)
    if (report) {
      report(0.61)
      await loadingFrame()
      if (serial !== this.serial) {
        field.plan.ngContact.value.dispose()
        disposeTree(field.group)
        return
      }
    }
    const env = design(course, this.detail)
    finishTree(env.group, this.materials, this.detail)
    markLayer(env.group, WORLD_LAYER)
    finishTree(field.group, this.materials, this.detail)
    this.clearStage(this.pending)
    this.designer = design
    this.number = number
    this.course = course
    this.env = env
    this.field = field
    this.air = new Atmosphere(course, this.materials, field.plan, this.particles)
    this.scene.fog = this.air.fog
    this.scene.add(this.air.group, this.env.group, this.field.group)
    this.rig.reset()
    if (report || duringFilm?.()) {
      report?.(0.72)
      await loadingFrame()
      if (serial !== this.serial) return
      await this.lens.prepare(
        this.renderer,
        this.scene,
        this.camera,
        (n) => {
          if (serial === this.serial) report?.(0.72 + n * 0.17)
        },
        () => serial !== this.serial,
      )
      if (serial !== this.serial) return
      // Allow the browser to paint progress *before* submitting the first
      // scene. Waiting only after render left 61% (76% in Setup) on screen.
      report?.(0.9)
      await loadingFrame()
    }
  }
  firstFrame(draw: () => boolean) {
    const submit = async () => {
      if (draw()) await this.presented()
    }
    return this.singleDevice ? isolatedFrame(submit) : submit()
  }
  /** A finished scene graph can still be several frames ahead of the GPU.
   * Give the browser a paint opportunity and observe the fence without
   * blocking the UI thread. Bound polling even if the driver stalls. */
  private async presented() {
    const gl = this.renderer.getContext()
    if (!('fenceSync' in gl)) {
      await loadingFrame()
      return
    }
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    try {
      gl.flush()
      const until = performance.now() + 1800
      for (let frame = 0; frame < 32 && performance.now() < until; frame++) {
        await loadingFrame()
        if (!fence || gl.isContextLost() || gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) break
      }
    } finally {
      if (fence) gl.deleteSync(fence)
    }
  }
  rebuild(c: Course, number = this.number) {
    // Several edits can arrive before another frame, for example on undo.
    // Retain at most one outgoing scene even when drawing is suspended.
    this.pending.release()
    // A committed edit can move the coast, roof supports or planted islands.
    // The top-down drag preview is drawn by Studio until the gesture ends.
    if (
      this.course !== c &&
      this.designer &&
      this.env &&
      (!this.course || landscapeKey(this.course) !== landscapeKey(c))
    ) {
      const next = this.designer(c, this.builtDetail)
      finishTree(next.group, this.materials, this.builtDetail)
      markLayer(next.group, WORLD_LAYER)
      disposeTree(this.env.group, this.pending)
      this.env = next
      this.scene.add(next.group)
    }
    this.course = c
    this.number = number
    const next = track(c, this.builtDetail, number, this.materials)
    if (this.field) {
      this.field.plan.ngContact.value.dispose()
      disposeTree(this.field.group, this.pending)
    }
    this.releaseShutter()
    this.air?.setCup(c, next.plan)
    finishTree(next.group, this.materials, this.builtDetail)
    this.field = next
    this.scene.add(next.group)
  }
  setTrace(points: Point[]) {
    if (this.trail) {
      disposeTree(this.trail)
      this.trail = undefined
    }
    if (!points.length) return
    const geo = new T.BufferGeometry().setFromPoints(points.map(v3))
    this.trail = new T.Line(
      geo,
      new T.LineBasicMaterial({ color: '#ffdc6b', depthTest: false, transparent: true, opacity: 0.95 }),
    )
    this.trail.renderOrder = 10
    this.scene.add(this.trail)
  }
  private adapt(dt: number, changingView: boolean) {
    if (dt <= 0) return
    this.smoothTime += 0.06 * (1000 * dt - this.smoothTime)
    if (this.quality !== 'auto') return
    this.headroom.observe(this.smoothTime, dt)
    const action = this.loadMonitor.observe(dt, changingView)
    if (!action) return
    if (action === 'emergency') {
      if (this.detail === 'low' && this.dpr <= 0.76) return
      // Avoid waiting 48 frames per step on a software renderer. Leave
      // the current stroke alone and keep the physics clock untouched.
      this.dpr = Math.min(this.dpr, 0.76)
      this.widthChanged = true
      this.lighten('low')
      return
    }
    // Step down from the real output resolution. Changes above the
    // pixel cap would waste multiple 48-frame windows on large panels.
    // The manual fraction is applied once at resize. Stay in unscaled
    // ratios here so Auto never tries to undo the player's choice.
    const real = rasterScale(this.detail, this.dpr, this.w, this.h)
    if (action === 'trim') {
      // A sustained 35–45 fps can benefit from a small scale change
      // without losing the high sky, layered lighting or set dressing.
      if (real > 0.94) {
        this.dpr = Math.max(0.9, real - 0.12)
        this.widthChanged = true
      }
    } else if (action === 'lower' && real > 0.78) {
      this.dpr = Math.max(0.76, real - 0.22)
      this.widthChanged = true
    } else if (action === 'lower' && this.detail !== 'low') {
      this.lighten(this.detail === 'high' ? 'medium' : 'low')
    } else if (action === 'recover') {
      const room = rasterScale(
        this.detail,
        Math.min(window.devicePixelRatio || 1, 1.38),
        this.w,
        this.h,
      )
      if (real + 0.001 < room) {
        this.dpr = Math.min(real + 0.12, room)
        this.widthChanged = true
      }
    }
  }
  draw(frame: Frame, delta: number, observed = delta) {
    // On CPU rendering don't keep resubmitting an unchanged view of a
    // stationary opponent. Only reduced motion on a static course can
    // reuse a frame. Moving gates, input, shots and replays stay live.
    let resting: string | undefined
    if (
      this.software &&
      frame.waitingTurn !== undefined &&
      frame.time.reduced &&
      !this.course?.movers.length
    ) {
      const { mode, yaw, pitch, zoom } = frame.view
      resting = [
        frame.waitingTurn,
        mode,
        yaw,
        pitch,
        zoom,
        this.canvas.clientWidth,
        this.canvas.clientHeight,
      ].join('/')
      if (observed > 0 && !this.widthChanged && resting === this.restingView) return true
    }
    // Direct submissions (the opening view, restored view or a photo)
    // must always complete in the calling task.
    const queue = observed > 0 ? this.queue : undefined
    if (queue && !queue.ready(performance.now())) return false
    try {
      this.drawScene(frame, delta, observed)
      this.restingView = resting
      queue?.submitted(performance.now())
      return true
    } finally {
      this.pending.release()
    }
  }
  private drawScene(frame: Frame, delta: number, observed: number) {
    if (!this.course || !this.air || !this.env || !this.field) return
    this.adapt(
      observed,
      frame.view.locked ||
        frame.motion?.cup !== undefined ||
        !!frame.entry ||
        !!frame.view.fly ||
        Math.hypot(frame.ball.vx, frame.ball.vy, frame.ball.vz) > 0.001,
    )
    this.resize()
    const c = this.course
    const finish = frame.motion?.cup
    const t = {
      ...frame.time,
      particlesOff: this.particleMode === 'off',
      detail: this.detail,
      plan: frame.view.mode === 'edit',
      inspect: frame.view.mode === 'inspect',
      survey:
        finish === undefined &&
        (['preview', 'overview', 'top'].includes(frame.view.mode) || !!frame.view.fly),
    }
    const view =
      frame.entry?.dry && frame.view.mode === 'shot'
        ? { ...frame.view, focus: frame.entry.centre, chase: undefined }
        : frame.view
    const focus = this.rig.update(c, view, delta, this.w, this.h, finish)
    this.materials.skybox.preview(t.ambience ?? c.hole.conditions, this.detail === 'high')
    const entry = frame.entry
    this.particles.configure(this.particleMode, this.detail === 'low', t.reduced)
    this.air.impact(entry)
    this.air.update(t, this.camera, focus, frame.ball, frame.snow)
    const u = this.materials.uniforms
    if (entry?.active && !entry.sea) {
      u.ngPondEntry.value.set(entry.origin.x, entry.origin.z, entry.t, entry.force)
      u.ngPondHeight.value.set(entry.origin.y, entry.dx, entry.dz)
    } else u.ngPondEntry.value.z = -1
    const show = shows[(t.ambience ?? c.hole.conditions).place]
    if (finish !== undefined && this.rig.finale) {
      u.ngColours.value = show.lights
      const orbit = this.rig.finale
      u.ngSalute.value.set(finish, Math.cos(orbit.fireAngle), -Math.sin(orbit.fireAngle), orbit.scale)
    } else u.ngSalute.value.x = -1
    u.ngDay.value = t.daylight
    u.ngClock.value = t.reduced ? 0 : t.seconds
    u.ngGust.value.set(t.wind.x, t.wind.z).multiplyScalar(t.reduced || t.plan ? 0 : 1)
    u.ngSun.value.copy(this.air.key.position).sub(this.air.key.target.position).normalize()
    const lights = (t.ambience ?? c.hole.conditions).lights
    u.ngLights.value = lights
    const { ngBeamAtlas, ngBeamGrid } = this.field.plan
    u.ngAirLamps.value = ngBeamAtlas?.value ?? null
    if (ngBeamGrid) u.ngAirGrid.value.copy(ngBeamGrid.value)
    u.ngAirGain.value = ngBeamAtlas && this.detail === 'high' ? lights : 0
    u.ngLantern.value = Math.min(1.7, Math.max(0, (0.82 - t.daylight) * 2.1) * lights)
    this.env.update(t)
    this.field.update(
      t,
      frame.hidePole ?? (frame.view.mode !== 'menu' && distance(frame.ball, c.cup) < 1.9),
    )
    this.field.group.visible = !this.placement.show(
      this.scene,
      c,
      this.materials,
      this.number,
      t,
      frame.preview?.(),
      frame.omit,
      this.pending,
    )
    this.field.pile?.(
      frame.ball,
      !frame.hidden &&
        (frame.view.mode === 'shot' || frame.view.mode === 'cup' || frame.view.mode === 'menu') &&
        !frame.view.fly,
    )
    this.player.update(
      c,
      entry ? { ...frame.ball, ...entry.centre } : frame.ball,
      frame.style,
      frame.ghosts,
      !!frame.hidden || (!!entry && !entry.visible),
      !!entry,
      entry?.dry ? entry.origin.y : undefined,
      this.motionBlur && !t.reduced ? (frame.playbackRate ?? 1) : 0,
    )
    const { locator, target } = this.player
    target.visible = false
    locator.visible = !entry && !frame.hidden && ['top', 'overview'].includes(frame.view.mode)
    if (locator.visible) {
      locator.position.copy(this.player.ball.position)
      target.position.set(c.cup.x, c.cup.y, c.cup.z)
      const pixel = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.h
      const eye = this.camera.position
      const ballSize = Math.max(0.26, pixel * 29 * locator.position.distanceTo(eye))
      const targetSize = Math.max(0.53, pixel * 25 * target.position.distanceTo(eye))
      locator.scale.setScalar(ballSize)
      target.scale.setScalar(targetSize)
      target.visible = distance(frame.ball, c.cup) > 0.56 * (ballSize + targetSize)
    }
    this.guides.update(
      c,
      frame.ball,
      frame.aim,
      frame.hidden ? 'off' : frame.guide,
      frame.meter === undefined
        ? undefined
        : { power: frame.meter, camera: this.camera, height: this.h, grip: !!frame.pull },
      t.reduced ? 0 : t.seconds,
      u.ngDeposit.value > 0 ? Math.min(1, u.ngAccumulation.value * 2) : 0,
    )
    const plan = frame.view.mode === 'edit'
    if (plan && frame.grid) {
      if (!this.grid) {
        this.grid = planGrid()
        this.scene.add(this.grid.panel)
      }
      this.grid.panel.visible = true
      this.grid.place(
        frame.view.focus,
        frame.view.range ?? 12,
        this.w / this.h,
        this.renderer.getPixelRatio(),
      )
    } else if (this.grid) this.grid.panel.visible = false
    this.env.group.visible = !plan
    this.air.backdrop(!plan)
    const r = this.renderer,
      camera = this.camera
    r.info.reset()
    this.field.cut.off()
    this.env.foreground?.off()
    // Keep camera-facing sparks out of the planar reflection pass.
    this.effects.group.visible = false
    if (!plan) this.air.reflect(r, this.scene, camera, this.detail)
    if (
      !t.survey &&
      (finish !== undefined || frame.view.mode === 'shot' || frame.view.mode === 'cup')
    ) {
      const subject = finish !== undefined ? c.cup : entry?.dry ? entry.centre : frame.ball
      this.field.cut.follow(camera.position, subject)
      // Only clear the tall foreground. Preserve the last 1.65 m beside the
      // subject, the terrain, shadows and the uncut planar reflection.
      this.env.foreground?.follow(camera.position, subject, -1.65)
    }
    this.effects.update(
      frame.motion,
      frame.ball,
      c.cup,
      camera,
      frame.style.color,
      this.h,
      this.rig.finale,
      entry,
      this.detail === 'low' || t.survey || t.reduced || this.particleMode === 'off' ? undefined : c,
      t.daylight,
      show,
      u.ngGust.value,
    )
    if (frame.pull?.travel) this.player.drawBack(camera, frame.pull)
    if (frame.ghosts.length) this.player.separateGhosts(camera.position)
    const lens =
      !plan &&
      this.lens.begin(r, camera, this.detail, u.ngDisc.value, t.daylight, this.quality === 'auto')
    if (!t.survey && !t.inspect) {
      r.render(this.scene, camera)
      let velocity: T.Texture | null = null
      if (lens && this.motionBlur && this.detail !== 'low' && !t.reduced) {
        if (this.tracked !== this.field.group) {
          this.tracked = this.field.group
          this.shutter.bind(this.tracked, this.env.group)
        }
        const target = r.getRenderTarget()
        if (target) velocity = this.shutter.draw(r, this.scene, camera, target, this.detail, t.seconds)
      } else this.releaseShutter()
      if (lens)
        this.lens.end(
          r,
          camera,
          c,
          this.air.key,
          true,
          t.ambience,
          velocity,
          this.shafts,
          t.reduced ? 0 : t.seconds,
        )
      return
    }
    this.shutter.reset()
    drawSurvey(r, this.scene, camera, t.inspect)
    if (lens) this.lens.end(r, camera, c, this.air.key, false, t.ambience)
  }
  private releaseShutter() {
    if (!this.tracked) return
    this.shutter.release()
    this.tracked = undefined
  }
  private clearStage(pending?: PendingMaterials) {
    this.pending.release()
    this.releaseShutter()
    this.placement.dispose(pending)
    this.air?.dispose(pending)
    if (this.field) {
      this.field.plan.ngContact.value.dispose()
      disposeTree(this.field.group, pending)
    }
    if (this.env) disposeTree(this.env.group, pending)
    this.setTrace([])
  }
  dispose() {
    this.serial++
    this.queue?.clear()
    this.clearStage()
    disposeTree(this.scene)
    this.lens.dispose()
    this.materials.dispose()
    this.particles.dispose()
    this.renderer.dispose()
    // A soft return to the guide keeps the tab alive. Give its context
    // slot back immediately, even when the browser defers garbage collection.
    this.renderer.forceContextLoss()
  }
}
