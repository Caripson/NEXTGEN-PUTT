/** NEXTGEN PUTT · Mini Golf World Tour · Created by Johan Caripson · GPL-3.0-only */
import { Online } from './online/client'
import { decimal } from './lang/counts'
import { golfer, installState, type MatchState, type Table, type Update } from './online/protocol'
import {
  Recorder,
  Playback,
  challengeRound,
  interpolateBall,
  trace,
  type Clip,
} from './replay/timeline'
import { SnowHistory } from './replay/snow'
import { Flight, afterglow } from './replay/flight'
import { immerse, rippleTime, lossKey, replayImpact, landfall } from './replay/immersion'
import { Archive } from './replay/archive'
import { initialShelf, type Reel } from './replay/reels'
import { observeChoice, historyAllowed, preferencesAllowed } from './storage/consent'
import { Soundscape } from './audio/soundscape'
import { isShowing } from './premiere/film'
import { RoundStore } from './storage/rounds'
import { Opponent } from './ai/opponent'
import { stance } from './input/stance'
import { recoverWaitingBalls } from './rules/relief'
import { destination } from './rules/progression'
import { participant, Setup } from './rules/setup'
import { acceptTurn, leaders, nextHole, resumeStroke } from './rules/match'
import { playable } from './course/validate'
import { starterRounds } from './course/rounds'
import { available, fetchHole, fetchRound } from './course/catalog'
import { bonusHole } from './bonus'
import { compile, type Course } from './course/geometry'
import {
  clamp,
  direction,
  distance,
  normalAngle,
  originalIds,
  expeditionIds,
  type OriginalId,
  flagFor,
  singleFlag,
  type Hole,
  type CourseFile,
  envelope,
} from './course/model'
import { Database } from './storage/database'
import { Library, downloadFile } from './storage/courses'
import { Arranger } from './editor/arranger'
import type { BuildSession } from './editor/buildSession'
import type { Recipe } from './editor/quickBuild'
import type { Studio, ToolShelf } from './editor/studio'
import { copyOf, Draft, emptyHole, type Snapshot } from './editor/draft'
import type { Point } from './course/model'
import type { Shot } from './simulation/physics'
import { Controls } from './input/controls'
import { en } from './lang/en'
import { sv } from './lang/sv'
import { classic } from './rules/styles'
import { cupView, midPoint, type CameraMode } from './render/camera'
import type { PlayableArea } from './render/framing'
import { World, type Frame } from './render/world'
import { PresentationClock, type FrameIntervals } from './render/intervals'
import {
  active,
  commit,
  createRound,
  current,
  seedFor,
  settle,
  type Mode,
  type Player,
  type Round,
  type Seat,
} from './rules/match'
import { StepClock, nextLie, startBall, step, type Ball, type Simulation } from './simulation/physics'
import { DT, daylightAt, windAt } from './simulation/world'
import { preferences, savePreferences, type Preferences } from './storage/preferences'

export type Screen =
  | 'home'
  | 'online'
  | 'game'
  | 'pause'
  | 'settings'
  | 'library'
  | 'builder'
  | 'studio'
  | 'setup'
  | 'replays'
  | 'watch'
  | 'invitation'
const neutral = () => ({ mode: 'shot' as CameraMode, yaw: 0, zoom: 1, pitch: 0 })
// A library entry, a saved snapshot and a preview can be distinct
// objects even when every part matches. An ID alone is insufficient for
// editable holes because two imports may share it and the same revision.
function sameHole(current: Hole, other: Hole) {
  return (
    current === other || (current.id === other.id && JSON.stringify(current) === JSON.stringify(other))
  )
}
export class Game {
  private listeners = new Set<() => void>()
  private revision = 0
  private raf = 0
  private last = 0
  private refresh = 0
  private clock = new StepClock()
  private presentation = new PresentationClock()
  private sim?: Simulation
  private previous?: Ball
  private fraction = 0
  private previewTime = 0
  private fly = 0
  private closeup = false
  private flagNumber = 9
  private busy = 0
  private flight = new Flight()
  private snow = new SnowHistory()
  private afterCup?: Clip
  private get showEffects() {
    return this.prefs.shotEffects && !this.prefs.reduced
  }
  private toastTime = 0
  private serial = 0
  private setupSequence = 0
  private lost = false
  private recovery = 0
  restoring?: number
  private closed = false
  world?: World
  intervals?: FrameIntervals
  input?: Controls
  course?: Course
  prefs = preferences()
  screen: Screen = 'home'
  sharing?: CourseFile
  invitation?: { file: CourseFile; index: number; area?: PlayableArea; accepting?: boolean }
  linkError?: 'size' | 'invalid' | 'unsupported'
  returnScreen: Screen = 'home'
  progress = 0
  error = ''
  loading = true
  round?: Round
  view = neutral()
  aim = 0
  area?: PlayableArea
  menuTop?: number
  // Uncommitted slider settings belong to a player on one hole. A new tee,
  // practice attempt or match creates fresh seats and starts at neutral power.
  private dials = new WeakMap<Seat, number>()
  toast = ''
  storageError = false
  saving = false
  db = new Database(() => {
    this.storageError = true
    this.changed()
  })
  audio = new Soundscape()
  archive = new Archive(this.db, historyAllowed)
  replayShelf = initialShelf()
  replayUnavailable = false
  playback?: Playback
  private recording?: Recorder
  private resumeAfterReplay?: Round
  private soundIndex = 0
  private shotSeat = 0
  private releaseYaw?: number
  challenge?: Clip
  attempts: {
    name: string
    remaining: number
    outcome: Simulation['outcome']
    loss: ReturnType<typeof lossKey>
  }[] = []
  library = new Library(this.db)
  showExamples = false
  showLists = false
  arrangement?: Arranger
  writingList = false
  pickingHole?: 'add' | 'replace'
  store = new RoundStore(
    this.db,
    () => {
      this.storageError = true
      this.changed()
    },
    historyAllowed,
  )
  private releaseChoice?: () => void
  opponent = new Opponent()
  setup?: Setup
  previewing = false
  shareWinner = false
  // Only a freshly completed hole can start a countdown. Never advance on
  // returning to results from a pause, a replay, a challenge or a reload.
  countDown = false
  advanceFailed = false
  parentRound?: Round
  private tools?: ToolShelf
  builder?: BuildSession
  studio?: Studio
  clipboard?: import('./editor/sets').Assembly
  private testShots: Shot[] = []
  private testTrail: Point[] = []
  private savingRevision = 0
  private stillBackdrop?: Course
  private stageAction = 0
  private lastStageRender = 0
  subscribe = (cb: () => void) => {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }
  snapshot = () => this.revision
  changed = () => {
    this.revision++
    for (const fn of this.listeners) fn()
  }
  private openingURL?: string
  retry(low = false) {
    const url = new URL(this.openingURL ?? location.href)
    if (low) url.searchParams.set('graphics', 'low')
    if (url.href === location.href) location.reload()
    else location.replace(url.href)
  }
  get interrupted() {
    return this.lost
  }
  get lang() {
    return this.prefs.language === 'sv' ? sv : en
  }
  private get onlineFlag() {
    const series = this.online?.table?.series
    if (series && series.holes.length > 1 && series.index < series.holes.length) return series.index + 1
  }
  get number() {
    if (this.challenge) return this.challenge.flag
    if (this.round?.mode === 'online' && this.onlineFlag) return this.onlineFlag
    if (this.round && ['tour', 'online', 'training'].includes(this.round.mode))
      return singleFlag(this.round.holes[this.round.index])
    if (this.round && this.round.mode !== 'quick' && this.round.mode !== 'test')
      return this.round.index + 1
    return this.course ? singleFlag(this.course.hole) : 9
  }
  get placeNumber() {
    return this.course ? flagFor(this.course.hole.conditions.place) : 9
  }
  get flying() {
    return this.fly > 0
  }
  get canHit() {
    return (
      !this.loading &&
      !this.error &&
      !this.lost &&
      !this.flying &&
      this.screen === 'game' &&
      this.round?.stage === 'ready' &&
      (this.round.mode !== 'online' ||
        (this.online?.canPlay === true &&
          this.round.serial === this.online.table?.match?.serial &&
          this.round.turn === this.online.table.you)) &&
      !current(this.round).cpu &&
      this.busy <= 0 &&
      !this.sim
    )
  }
  // The saved turn advances immediately on settlement. Keep the HUD, ghosts and
  // playback speed with the visible ball until its final frame has been shown.
  get displayTurn() {
    return this.sim ? this.shotSeat : (this.round?.turn ?? 0)
  }
  get ball() {
    return (
      this.sim?.ball ??
      (this.round ? active(this.round).ball : this.course ? startBall(this.course) : undefined)
    )
  }
  get wind() {
    const r = this.round,
      c = this.course!
    return windAt(
      c.hole.conditions,
      this.sim?.seed ?? (r ? seedFor(r) : 7),
      this.sim?.tick ?? r?.tick ?? this.previewTime / DT,
    )
  }
  get remaining() {
    return this.course && this.ball ? distance(this.course.cup, this.ball) : 0
  }
  get dial() {
    return (this.round && this.dials.get(active(this.round))) ?? 0.48
  }
  setDial(thousandths: number) {
    if (!this.canHit || !this.round || this.prefs.controls !== 'set' || !Number.isFinite(thousandths))
      return
    this.dials.set(active(this.round), clamp(Math.round(thousandths), 1, 1000) / 1000)
    this.changed()
  }
  // A charge is a preview only. Cancelling leaves the stance untouched.
  get heading() {
    const steer = this.input?.charge.turn
    return steer ? normalAngle(this.aim + steer) : this.aim
  }
  get headingText() {
    // Preserve the hundredth for 0.05° keyboard steps at every bearing.
    const centidegrees = Math.round(this.heading * 100)
    return decimal(this.prefs.language, centidegrees / 100, centidegrees % 10 ? 2 : 1)
  }
  get power() {
    return this.prefs.controls === 'set' ? this.dial : (this.input?.charge.effective ?? 0)
  }
  private suspend() {
    if (!this.online) return this.pause()
    // Neither a focus change nor a graphics reset can pause the other
    // players. Drop unfinished input, keep the table and let frame()
    // wait for visibility and a working canvas. An explicit Pause stays.
    this.last = 0
    this.presentation.reset()
    this.intervals?.interrupt()
    if (document.hidden || this.lost) this.audio.quiet()
  }
  private graphicsLost() {
    this.recovery++
    this.restoring = undefined
    this.lost = true
    this.world?.graphicsLost()
    this.input?.cancel()
    this.suspend()
    this.error = this.lang.interrupted
    this.changed()
  }
  private async restoreGraphics() {
    if (this.closed || !this.world || !this.lost) return
    const world = this.world
    const course = this.course
    const recovery = ++this.recovery
    const replaced = () => this.closed || recovery !== this.recovery
    const interrupted = () => replaced() || !course || course !== this.course || this.loading
    this.stillBackdrop = undefined
    try {
      await world.restoreGraphics((n) => {
        this.restoring = n
        this.changed()
      }, interrupted)
      if (!interrupted()) {
        await world.firstFrame(() => {
          if (interrupted()) return false
          this.render(0, true)
          return true
        })
      }
    } catch {
      if (!replaced()) this.graphicsLost()
      return
    }
    if (replaced()) return
    this.restoring = undefined
    this.lost = false
    this.last = 0
    if (this.error === this.lang.interrupted) this.error = ''
    this.signalReady()
    this.changed()
  }
  init(canvas: HTMLCanvasElement, context?: AudioContext) {
    this.closed = false
    // A one-launch recovery also works before IndexedDB and WebGL exist,
    // with storage disabled, and without overwriting a saved preference.
    const url = new URL(location.href)
    if (url.searchParams.get('graphics') === 'low') {
      this.prefs = { ...this.prefs, quality: 'low' }
      url.searchParams.delete('graphics')
      history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    }
    document.documentElement.lang = this.prefs.language
    try {
      this.world = new World(canvas, this.prefs.quality, this.prefs.resolution)
    } catch (error) {
      if (context) void context.close().catch(() => {})
      console.error(error)
      this.error = this.lang.webgl
      this.changed()
      return
    }
    canvas.addEventListener('webglcontextlost', (e) => {
      if (this.closed) return
      e.preventDefault()
      this.graphicsLost()
    })
    // During a driver reset the browser can announce restoration before GL can answer
    // capability queries. Wait for a healthy context before Three rebuilds its resources.
    canvas.addEventListener(
      'webglcontextrestored',
      (e) => {
        const gl = this.world?.renderer.getContext()
        if (
          gl &&
          !gl.isContextLost() &&
          gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT) &&
          gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
        )
          return
        e.stopImmediatePropagation()
        this.graphicsLost()
      },
      { capture: true },
    )
    canvas.addEventListener('webglcontextrestored', () => void this.restoreGraphics())
    this.input = new Controls(canvas, {
      canHit: () => this.canHit,
      stance: () => this.aim,
      hit: (p, angle) => this.putt(p, angle),
      adjust: (...d) => this.adjust(...d),
      outside: () => this.escape(),
      reset: () => this.resetView(),
      cycle: () => this.cycle(),
      suspend: () => this.suspend(),
      resize: () => {
        this.stillBackdrop = undefined
        this.world?.resize()
      },
      changed: this.changed,
      mode: () => this.prefs.controls,
      preset: () => this.dial,
      setPreset: (v) => this.setDial(v),
      nudge: (v) => this.nudge(v),
    })
    this.audio.listen(context)
    if (context && isShowing()) this.audio.prepareMenu(this.prefs)
    this.releaseChoice = observeChoice(() => {
      if (preferencesAllowed()) {
        const next = preferences()
        if (next.quality !== this.prefs.quality || next.resolution !== this.prefs.resolution) {
          this.stillBackdrop = undefined
          this.world?.configure(next.quality, next.resolution)
        }
        this.prefs = next
        this.syncOnlineStyle()
        document.documentElement.lang = next.language
        if (!savePreferences(next)) this.storageError = true
      }
      if (historyAllowed()) {
        void this.store.restoreLast().then(this.changed)
        void this.archive.restore().then(this.changed)
      }
      this.changed()
    })
    this.raf = requestAnimationFrame(this.frame)
    void this.store.open().then(this.changed)
    window.addEventListener('hashchange', this.receiveLink)
    this.openingURL = location.href
    void this.welcomeShortcut().then(() => {
      if (!this.error) this.openingURL = undefined
    })
  }
  private receiveLink = () => {
    // Following another fragment in the same tab should work from the
    // main menu. Never interrupt a round, a draft or an open dialog.
    if (this.closed || !location.hash.startsWith('#course=')) return
    if (this.screen === 'home' && !this.loading && !this.linkError && !this.error) {
      void this.welcomeShortcut()
    }
  }
  /** Consume the route once, so reloading during a shot returns to the
   * normal resume flow. A shared course is isolated from local progress. */
  private async welcomeShortcut() {
    const url = new URL(location.href)
    if (url.hash.startsWith('#course=')) {
      history.replaceState(history.state, '', url.pathname)
      this.progress = 0
      this.loading = true
      this.linkError = undefined
      this.changed()
      try {
        const { openLink } = await import('./storage/link')
        const data = await openLink(url.hash)
        if (this.closed) return
        const holes = data.holes.map((h) => copyOf(h, h.name))
        this.invitation = { file: envelope(holes, data.name), index: 0 }
        this.screen = 'invitation'
        await this.setCourse(holes[0], { flag: 1 })
      } catch (error) {
        if (this.closed) return
        this.invitation = undefined
        this.loading = false
        const failure = error && typeof error === 'object' && 'reason' in error && error.reason
        this.linkError = failure === 'unsupported' || failure === 'size' ? failure : 'invalid'
        await this.home()
      }
      return
    }
    const keys = ['room', 'online', 'studio', 'replays', 'match', 'tour', 'expedition'] as const
    const action = keys.find((key) => url.searchParams.has(key))
    if (!action) return this.home()
    const value = url.searchParams.get(action)
    const requestedTool = url.searchParams.get('tool')
    for (const key of [...keys, 'tool']) url.searchParams.delete(key)
    history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    try {
      if (action === 'online' || action === 'room')
        return this.openOnline(action === 'room' ? (value ?? '') : '')
      if (action === 'tour' && value === 'grand-tour') return await this.configure('grand')
      if (action === 'expedition' || (action === 'tour' && value === 'expedition'))
        return await this.configure('expedition')
      const collection =
        (action === 'match' || action === 'studio') && starterRounds.find((r) => r.slug === value)
      if (collection) {
        const file = await fetchRound(collection)
        if (this.closed) return
        if (action === 'match') return await this.configure(false, file.holes, undefined, file.name)
        await this.home()
        if (this.closed || this.error || this.screen !== 'home') return
        await this.openLibrary(false, true)
        if (!this.closed) this.arrange(new Arranger(file.name, { ...file, id: collection.slug }))
        return
      }
      const extra =
        value && (action === 'match' || action === 'studio') ? await bonusHole(value) : undefined
      if (this.closed) return
      if (extra && !playable(extra)) throw new Error('Unplayable example')
      const original = originalIds.find((id) => id === value)
      if (action === 'match' || action === 'tour') {
        const selected = extra ? copyOf(extra, extra.name) : original
        return await this.configure(
          action === 'tour',
          undefined,
          action === 'match' ? selected : undefined,
        )
      }
      if (action === 'studio' && value === 'build') return await this.quickBuild()
      if (action === 'studio' && value === 'learn') {
        await this.library.open()
        if (!this.closed) await this.learn()
        return
      }
      if (action === 'studio' && value && value !== 'examples' && value !== 'round') {
        const { scenes, example } = await import('./editor/scenes')
        const id = scenes.find((scene) => scene === value)
        const source = id ? example(id) : original ? await fetchHole(original) : extra
        if (this.closed) return
        if (source) {
          await this.library.open()
          if (!this.closed) {
            const { isTool } = await import('./editor/palette')
            const name = id ? this.lang.scenes[id] : source.name
            await this.edit({ hole: copyOf(source, original ? name + ' · ' + this.lang.copy : name) })
            if (requestedTool && isTool(requestedTool)) this.studio?.selectTool(requestedTool)
          }
          return
        }
      }
      await this.home()
      if (this.closed || this.error || this.screen !== 'home') return
      if (action === 'studio') await this.openLibrary(value === 'examples', value === 'round')
      else await this.openReplays()
    } catch (error) {
      console.error(error)
      this.error = this.lang.loadError
      this.changed()
    }
  }
  dispose() {
    this.onlineGeneration++
    this.online?.dispose()
    this.online = undefined
    window.removeEventListener('hashchange', this.receiveLink)
    this.opponent.dispose()
    this.releaseChoice?.()
    this.audio.dispose()
    this.closed = true
    cancelAnimationFrame(this.raf)
    this.input?.dispose()
    this.studio?.lab?.dispose()
    this.world?.dispose()
  }
  option<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    this.prefs = { ...this.prefs, [key]: value }
    if (key === 'onlineColor' || key === 'onlineAvatar') this.syncOnlineStyle()
    if (!savePreferences(this.prefs, key)) this.storageError = true
    if (key === 'language') document.documentElement.lang = this.prefs.language
    if (key === 'reduced' || key === 'particles' || key === 'motionBlur' || key === 'shafts')
      this.stillBackdrop = undefined
    if (key === 'quality') {
      this.stillBackdrop = undefined
      this.world?.configure(this.prefs.quality, this.prefs.resolution)
    } else if (key === 'resolution') {
      this.stillBackdrop = undefined
      this.world?.setResolution(this.prefs.resolution)
    }
    this.changed()
  }
  get menuMusic() {
    return this.screen === 'home' || (this.screen === 'settings' && this.returnScreen === 'home')
  }
  keyboardHelp = false
  settings(keys = false) {
    this.keyboardHelp = keys
    this.returnScreen = this.screen
    this.screen = 'settings'
    this.changed()
  }
  /** Load with input and the clock suspended. Install the new camera, lie
   * and turn before drawing, so neither the old course nor a menu camera
   * can be underneath the new controls while shaders are still compiling. */
  private async setCourse(
    hole: Hole,
    {
      flag,
      progress = 0,
      enter,
      preview,
    }: {
      flag?: number
      progress?: number
      enter?: () => void
      preview?: Course
    } = {},
  ) {
    const course = preview && sameHole(preview.hole, hole) ? preview : compile(hole)
    this.course = course
    this.loading = true
    this.flagNumber = flag ?? this.number
    await this.world!.load(
      course,
      this.flagNumber,
      (n) => {
        this.progress = progress + (1 - progress) * n
        this.changed()
      },
      isShowing,
    )
    if (this.closed || course !== this.course) return
    await this.world!.firstFrame(() => {
      if (this.closed || course !== this.course) return false
      enter?.()
      this.render(0, true)
      this.progress = 0.96
      this.changed()
      return true
    })
    if (this.closed || course !== this.course) return
    this.last = 0
    this.progress = 1
    this.loading = false
    this.changed()
  }
  share(holes: Hole[], name?: string) {
    if (!holes.length) return
    this.sharing = envelope(holes, name || holes[0].name)
    this.changed()
  }
  async inspectInvitation(delta: number) {
    const entry = this.invitation
    if (!entry || this.loading || this.screen !== 'invitation') return
    const list = entry.file.holes
    entry.index = (entry.index + delta + list.length) % list.length
    this.progress = 0
    try {
      await this.setCourse(list[entry.index], { flag: entry.index + 1 })
    } catch {
      this.linkError = 'invalid'
      await this.home()
    }
  }
  // Only the artwork and colour are preferences. Keep the name in this tab.
  private profile = { name: '', avatar: this.prefs.onlineAvatar, color: this.prefs.onlineColor }
  private syncOnlineStyle() {
    this.profile.avatar = this.prefs.onlineAvatar
    this.profile.color = this.prefs.onlineColor
  }
  online?: Online
  private onlineMatch?: string
  private authoritative?: MatchState
  private onlineGeneration = 0
  onlineStarting = false

  openOnline(code = '') {
    this.online?.dispose()
    this.screen = 'online'
    this.loading = false
    this.online = new Online(this.profile, code, this.onlineUpdate)
    void this.online.connect()
  }
  private clearOnlineRound() {
    this.onlineGeneration++
    this.onlineStarting = false
    this.onlineMatch = undefined
    this.authoritative = undefined
    this.input?.cancel()
    this.audio.endSalute()
    this.resetReplay()
    this.sim = undefined
    this.previous = undefined
    this.afterCup = undefined
    this.releaseYaw = undefined
    this.toast = ''
    this.toastTime = this.busy = this.fly = 0
    this.round = undefined
    this.countDown = false
    this.clock.reset()
    this.world?.rig.reset()
    if (this.loading) {
      this.course = undefined
      this.world?.cancelLoad()
      this.loading = false
    }
    this.screen = 'online'
  }
  private onlineUpdate = (event?: Update) => {
    const net = this.online
    if (!net) return
    const table = net.table
    if (event?.type === 'closed') {
      // Finished rooms expire after a few minutes. The local recording
      // remains playable and Close can take the viewer back to the lobby.
      if (this.playback && this.resumeAfterReplay?.mode === 'online') {
        this.resumeAfterReplay = undefined
        this.round = undefined
      } else this.clearOnlineRound()
    } else if (table?.match && this.onlineMatch !== table.match.id) {
      // A server match interrupts any practice state, including a held
      // pointer, a ball in flight, a pause, settings or the practice result.
      this.clearOnlineRound()
      this.onlineMatch = table.match.id
      void this.enterOnline(table)
    } else if (event?.type === 'table') this.signalReady()
    if (!net.active && this.round?.mode === 'online') this.input?.cancel()
    this.changed()
  }
  private signalReady() {
    const table = this.online?.table
    if (
      this.online?.active &&
      table?.match &&
      !this.lost &&
      !this.onlineStarting &&
      this.round?.mode === 'online' &&
      this.round.id === table.match.id &&
      !table.players[table.you].ready
    )
      this.online.ready(table.match.id)
  }
  practiceOnline() {
    if (!this.online?.queued || this.loading || this.onlineStarting) return
    void this.enterOnline()
  }
  // The online menu only blocks input. Let acknowledged shots finish
  // behind the menu so every player sees the same result.
  private get onlineMenu() {
    return (
      this.round?.mode === 'online' &&
      (this.screen === 'pause' || (this.screen === 'settings' && this.returnScreen === 'pause'))
    )
  }
  private async enterOnline(table?: Table) {
    const net = this.online!
    const generation = ++this.onlineGeneration
    const state = table?.match
    const id = table?.hole ?? 'krabi'
    this.onlineStarting = true
    this.progress = 0
    this.loading = true
    this.changed()
    try {
      const [hole] = await Promise.all([
        fetchHole(id),
        state && !table?.series?.index
          ? new Promise<void>((resolve) => window.setTimeout(resolve, 1800))
          : undefined,
      ])
      if (generation !== this.onlineGeneration) return
      const players = table ? table.players.map(golfer) : [golfer(net.profile)]
      await this.start(state ? 'online' : 'training', [hole], players, state?.seed, state)
      if (generation !== this.onlineGeneration) return
      this.onlineStarting = false
      this.signalReady()
      this.changed()
    } catch {
      if (generation !== this.onlineGeneration) return
      this.clearOnlineRound()
      net.leave('load')
      this.changed()
    }
  }
  /** Animate each acknowledged stroke in order. A reconnect may skip entire
   * animations. In that case recover the latest server lie directly. */
  private syncOnlineRound() {
    const net = this.online
    const r = this.round
    const state = net?.table?.match
    if (
      !net ||
      !state ||
      !r ||
      r.mode !== 'online' ||
      this.sim ||
      this.onlineStarting ||
      (this.screen !== 'game' && !this.onlineMenu) ||
      state.id !== r.id
    )
      return
    while (net.shots.length && net.shots[0].table.match!.serial <= r.serial) net.shots.shift()
    const next = net.shots[0]
    if (next && next.table.match!.serial === r.serial + 1 && r.stage === 'ready') {
      net.shots.shift()
      this.authoritative = next.table.match
      r.tick = next.shot.tick
      this.issue(next.shot)
      return
    }
    if (
      state.serial !== r.serial ||
      state.turn !== r.turn ||
      state.stage !== r.stage ||
      state.seats.some((seat, i) => seat.done !== r.seats[i].done)
    ) {
      net.shots = []
      this.input?.cancel()
      installState(r, state)
      this.clock.reset()
      this.world?.rig.reset()
      this.resetView()
    }
  }
  async home() {
    if (this.online) {
      this.online.dispose()
      this.online = undefined
      this.clearOnlineRound()
    }
    this.arrangement = undefined
    this.pickingHole = undefined
    this.invitation = undefined
    this.sharing = undefined
    this.countDown = false
    const sequence = ++this.setupSequence
    this.resetReplay()
    this.input?.cancel()
    this.sim = undefined
    this.round = undefined
    this.opponent.cancel()
    this.setup = undefined
    this.parentRound = undefined
    this.shareWinner = false
    this.previewing = false
    this.studio?.lab?.dispose()
    this.studio = undefined
    this.world?.setTrace([])
    this.screen = 'home'
    this.view = neutral()
    this.toast = ''
    this.busy = 0
    this.fly = 0
    // Quick Play should use the tee behind the menu. Keep the last
    // played layout when possible, avoiding a GPU teardown and two
    // unnecessary course switches between consecutive games.
    const stay =
      this.course &&
      this.store.last &&
      this.flagNumber === singleFlag(this.course.hole) &&
      sameHole(this.course.hole, this.store.last)
    try {
      if (!stay && (this.course?.hole.id !== 'krabi' || this.flagNumber !== 9)) {
        this.progress = 0
        this.loading = true
        this.changed()
        const hole = await fetchHole('krabi')
        if (sequence !== this.setupSequence) return
        await this.setCourse(hole)
      }
      this.changed()
    } catch (error) {
      console.error(error)
      this.error = this.lang.loadError
      this.changed()
    }
  }
  private resetReplay() {
    this.replayUnavailable = false
    this.playback = undefined
    this.recording = undefined
    this.challenge = undefined
    this.attempts = []
    this.resumeAfterReplay = undefined
  }
  async openReplays() {
    await this.archive.open()
    this.replayShelf = initialShelf()
    this.screen = 'replays'
    this.changed()
  }
  get best() {
    const r = this.parentRound ?? this.round
    return r ? this.archive.best(r.id) : undefined
  }
  get matchReel() {
    const r = this.parentRound ?? this.round
    if (!r) return
    const series = r.mode === 'online' ? this.online?.table?.series : undefined
    return this.archive.match(series?.id ?? r.id)
  }
  watchMatch(reel: Reel, index = 0) {
    if (this.loading || !reel.clips[index]) return
    return this.watch(reel.clips[index], false, { reel, index })
  }
  skipTo(index: number, restart = false) {
    const player = this.playback
    if (this.loading || this.screen !== 'watch' || !player?.sequence) return
    const { reel } = player.sequence
    if (!reel.clips[index]) return
    return this.watch(reel.clips[index], false, { reel, index }, restart)
  }
  recordingFor(item: Clip) {
    const clip = this.archive.playable(item)
    this.replayUnavailable = !clip
    if (!clip) {
      if (this.playback) this.playback.paused = true
      this.changed()
    }
    return clip
  }
  async watch(item: Clip, instant = false, sequence?: Playback['sequence'], restart = false) {
    const previous = this.playback
    const advancing = sequence && previous?.sequence?.reel === sequence.reel
    const clip = this.recordingFor(item)
    if (!clip) return
    if (!instant && !advancing && this.screen !== 'replays' && this.round?.stage !== 'final') return
    this.input?.cancel()
    if (!instant && !advancing) {
      this.countDown = false
      this.resumeAfterReplay = this.round
    }
    this.audio.endSalute()
    const enter = () => {
      const current = new Playback(clip, instant, sequence)
      if (advancing && previous) {
        current.paused = !restart && previous.paused
        current.slow = previous.slow
        current.camera = previous.camera
      }
      this.playback = current
      this.screen = 'watch'
      this.world?.rig.reset()
      this.last = 0
    }
    if (
      !instant &&
      (!advancing ||
        !this.course ||
        this.flagNumber !== clip.flag ||
        !sameHole(this.course.hole, clip.hole))
    ) {
      this.progress = 0
      try {
        return await this.setCourse(clip.hole, { flag: clip.flag, preview: this.course, enter })
      } catch {
        this.error = this.lang.loadError
        this.changed()
        return
      }
    }
    enter()
    this.changed()
  }
  async closeWatch() {
    this.audio.endSalute()
    const instant = this.playback?.instant
    this.playback = undefined
    if (instant) {
      this.screen = 'game'
      this.busy = 0
      this.sim = undefined
      this.previous = undefined
      this.toast = ''
      this.resetView()
    } else if (this.resumeAfterReplay) {
      const r = (this.round = this.resumeAfterReplay)
      this.resetReplay()
      this.screen = 'game'
      await this.setCourse(r.holes[r.index], { preview: this.course })
    } else if (this.online) {
      this.clearOnlineRound()
    } else {
      this.resetReplay()
      await this.home()
      this.screen = 'replays'
    }
    this.last = 0
    this.world?.rig.reset()
    this.changed()
  }
  async beat(item: Clip) {
    if (this.online || this.playback?.instant || (this.round && this.round.stage !== 'final')) return
    const clip = this.recordingFor(item)
    if (!clip) return
    this.countDown = false
    if (!this.playback) this.resumeAfterReplay = this.round
    this.playback = undefined
    this.challenge = clip
    this.attempts = []
    await this.setCourse(clip.hole, {
      flag: clip.flag,
      preview: this.course,
      enter: () => this.retryChallenge(),
    })
  }
  retryChallenge() {
    if (!this.challenge || !this.course) return
    this.input?.cancel()
    this.world?.setTrace([])
    this.round = challengeRound(
      this.course,
      this.challenge,
      this.lang.player + ' ' + (this.attempts.length + 1),
    )
    this.sim = undefined
    this.previous = undefined
    this.busy = 0
    this.toast = ''
    this.screen = 'game'
    this.clock.reset()
    this.resetView()
    if (this.challenge.stroke > 1) this.aim = this.view.yaw = stance(this.course, this.challenge.from)
    this.world?.rig.reset()
    this.changed()
  }
  exitChallenge() {
    this.input?.cancel()
    this.sim = undefined
    this.previous = undefined
    this.busy = 0
    this.toast = ''
    this.world?.setTrace([])
    this.challenge = undefined
    void this.closeWatch()
  }
  async quickBuild() {
    this.input?.cancel()
    this.loading = true
    this.progress = 0
    this.changed()
    try {
      const [{ BuildSession }] = await Promise.all([
        import('./editor/buildSession'),
        this.library.open(),
      ])
      if (this.closed) return
      this.builder = new BuildSession(this.lang.forge.defaultName)
      this.screen = 'builder'
      this.round = undefined
      this.sim = undefined
      await this.setCourse(this.builder.layout.hole)
    } catch (error) {
      console.error(error)
      this.error = this.lang.loadError
      this.changed()
    }
  }
  async design(patch: Partial<Recipe>) {
    const session = this.builder
    if (!session || session.progress < 1 || this.screen !== 'builder' || this.loading) return
    const prev = session.choice
    try {
      session.update(patch)
      const next = compile(session.layout.hole)
      const flag = singleFlag(next.hole)
      if (prev.place === session.choice.place) this.world!.rebuild(next, flag)
      else {
        session.progress = 0
        this.changed()
        await this.world!.load(next, flag, (n) => {
          session.progress = n
          this.changed()
        })
        if (session !== this.builder || this.closed) return
        session.progress = 1
      }
      this.flagNumber = flag
      this.course = next
      this.changed()
    } catch (error) {
      console.error(error)
      this.error = this.lang.loadError
      this.changed()
    }
  }
  async keepDesign(action: 'edit' | 'play' | 'ai') {
    const session = this.builder
    if (!session || session.progress < 1 || this.loading) return
    this.builder = undefined
    await this.edit({ hole: session.layout.hole })
    if (action !== 'edit') await this.testDraft(action === 'ai')
  }
  arrange(draft: Arranger) {
    this.arrangement = draft
    this.pickingHole = undefined
    this.showLists = true
    this.writingList = false
    let write = 0
    draft.onChange = () => {
      if (this.arrangement !== draft) return
      if (this.pickingHole === 'replace' && !draft.selected) this.pickingHole = undefined
      const token = ++write
      this.writingList = true
      void this.library.writeArrangement(draft.file()).then(() => {
        if (this.arrangement !== draft || token !== write) return
        this.writingList = false
        this.changed()
      })
      this.changed()
    }
    this.changed()
  }
  closeArrangement(save = false) {
    const draft = this.arrangement
    if (!draft || draft.inEditor) return
    if (save && draft.holes.length) void this.library.writeArrangement(draft.file(true))
    this.arrangement = undefined
    this.pickingHole = undefined
    this.changed()
  }
  async openLibrary(showExamples = false, lists = false) {
    this.showExamples = showExamples
    this.showLists = lists || !!this.arrangement
    this.builder = undefined
    this.input?.cancel()
    if (this.screen === 'studio') this.studio?.d.finish()
    this.arrangement?.endEdit()
    await this.library.open()
    this.studio?.lab?.dispose()
    this.studio = undefined
    this.round = undefined
    this.sim = undefined
    this.world?.setTrace([])
    this.screen = 'library'
    this.changed()
  }
  async learn() {
    await this.edit({ hole: emptyHole(this.lang.lesson.name) }, true)
  }
  async edit(snapshot: Snapshot, lesson = false) {
    this.busy = 0
    this.toast = ''
    this.round = undefined
    this.sim = undefined
    this.screen = 'studio'
    this.progress = 0
    this.loading = true
    this.changed()
    const { Studio, ToolShelf } = await import('./editor/studio')
    const d = new Draft(snapshot.hole, snapshot.proof)
    if (snapshot.selection) d.selectMany(snapshot.selection)
    else if (snapshot.selected) d.select(snapshot.selected)
    this.tools ??= ToolShelf.load(() => {
      this.storageError = true
    })
    const studio = new Studio(d, this.world!, this.changed, this.tools)
    this.studio = studio
    d.onChange = (save) => {
      if (this.studio !== studio) return
      studio.invalidate()
      if (save) {
        studio.warning = undefined
        void this.saveDraft()
        if (this.screen === 'studio') {
          if (d.hole.conditions.place !== this.course?.hole.conditions.place) {
            void this.setCourse(d.hole)
          } else {
            this.course = d.course
            this.world?.rebuild(this.course, this.number)
          }
        }
      }
    }
    if (lesson) studio.startLesson()
    else if (!this.library.find(d.hole.id)) void this.saveDraft()
    await this.setCourse(d.hole)
    this.world?.setTrace([])
    studio.invalidate()
  }
  private async saveDraft() {
    if (!this.studio) return
    const serial = ++this.savingRevision
    this.saving = true
    const data = this.studio.d.data
    this.arrangement?.capture(data.hole)
    const ok = await this.library.save(data)
    if (!ok) this.storageError = true
    if (serial === this.savingRevision) this.saving = false
    this.changed()
  }
  async testDraft(cpu = false) {
    const studio = this.studio
    if (!studio || studio.issues.some((i) => i.fatal)) return
    this.testShots = []
    this.testTrail = []
    this.world?.setTrace([])
    const player: Player = {
      ...classic,
      name: cpu ? 'Master' : this.lang.player + ' 1',
      cpu: cpu ? 'Master' : undefined,
    }
    await this.start('test', [studio.d.hole], [player], studio.trials.seed)
    this.world?.rig.reset()
  }
  returnToEditor() {
    const studio = this.studio
    if (!studio) return
    this.opponent.cancel()
    this.input?.cancel()
    this.sim = undefined
    this.previous = undefined
    this.toast = ''
    this.busy = 0
    this.round = undefined
    this.screen = 'studio'
    if (this.testTrail.length) studio.d.trace = this.testTrail
    this.world?.setTrace(studio.d.showTrace ? studio.d.trace : [])
    this.world?.rig.reset()
    studio.invalidate()
  }
  async configure(
    tour: boolean | 'expedition' | 'grand' = false,
    holes?: Hole[],
    place?: OriginalId | Hole,
    listName?: string,
  ) {
    this.arrangement = undefined
    this.pickingHole = undefined
    const sequence = ++this.setupSequence
    const preview = this.screen === 'invitation' ? this.course : undefined
    this.loading = true
    this.progress = 0
    this.changed()
    this.studio?.lab?.dispose()
    this.studio = undefined
    this.round = undefined
    this.sim = undefined
    this.world?.setTrace([])
    try {
      let loaded = 0
      const ids = tour === 'expedition' ? expeditionIds : tour === true ? available : originalIds
      const originals = await Promise.all(
        ids.map(async (id) => {
          const h = await fetchHole(id)
          this.progress = (++loaded / ids.length) * 0.38
          this.changed()
          return h
        }),
      )
      await this.library.open()
      if (sequence !== this.setupSequence) return
      const personal = this.library.holes.map((v) => v.hole).filter(playable)
      this.setup = new Setup(!!tour, originals, personal, this.lang.player, holes)
      if (typeof place === 'object') this.setup.selected = this.setup.includeSnapshot(place)
      else if (place)
        this.setup.selected = Math.max(
          0,
          originals.findIndex((h) => h.id === place),
        )
      this.setup.listName = listName || this.lang.playlist + ' ' + (this.library.playlists.length + 1)
      this.screen = 'setup'
      await this.setCourse(this.setup.hole, { progress: 0.38, preview })
    } catch (error) {
      console.error(error)
      this.error = this.lang.loadError
      this.changed()
    }
  }
  async chooseHole(index: number) {
    const setup = this.setup
    if (!setup) return
    setup.selected = setup.wrap(index)
    const id = ++this.setupSequence
    this.previewing = true
    const next = compile(setup.hole)
    this.changed()
    await this.world?.load(next, singleFlag(next.hole))
    if (id === this.setupSequence) {
      this.course = next
      this.previewing = false
      this.changed()
    }
  }
  async duel(h: Hole | undefined = this.studio?.d.hole ?? this.course?.hole) {
    if (!h || !playable(h)) return
    this.opponent.cancel()
    await this.configure(false, [h])
    if (this.setup) {
      this.setup.players[1] = participant(1, this.lang.player)
      this.changed()
    }
  }
  kickoff() {
    const setup = this.setup
    if (!setup || !setup.valid || this.previewing) return
    void this.start(setup.tour ? 'tour' : 'local', setup.sequence, setup.players)
  }
  quick() {
    if (!this.course) return
    const h = this.store.last
    const selected = h && !sameHole(h, this.course.hole) ? h : this.course.hole
    void this.start('quick', [selected], [{ ...classic, name: this.lang.player + ' 1' }])
  }
  private persist() {
    const r = this.round
    if (r) this.store.save(r, this.parentRound)
  }
  async continueRound() {
    const saved = this.store.saved
    if (!saved) return
    this.countDown = false
    this.advanceFailed = false
    const r = structuredClone(saved)
    this.parentRound = structuredClone(this.store.regulation)
    void this.archive.open().then(() => {
      if (this.round === r) this.snow.resume(r, saved, this.archive)
      this.changed()
    })
    this.input?.cancel()
    this.opponent.cancel()
    this.round = r
    this.setup = undefined
    this.studio?.lab?.dispose()
    this.studio = undefined
    await this.setCourse(r.holes[r.index], {
      preview: this.screen === 'home' ? this.course : undefined,
      enter: () => {
        this.releaseYaw = undefined
        if (recoverWaitingBalls(r, this.course!)) {
          this.persist()
          this.toast = this.lang.freeDrop
          this.toastTime = 1.96
        }
        this.sim = resumeStroke(r, this.course!)
        if (this.sim) this.record(r, this.sim)
        this.serial = r.serial
        this.busy = 0
        this.previous = undefined
        this.screen = 'game'
        this.clock.reset()
        this.resetView()
        if (r.pending) this.aim = this.view.yaw = r.pending.shot.yaw
      },
    })
  }
  async advanceHole() {
    const r = this.round,
      previous = this.course
    if (!r || !previous || this.loading || this.transition || this.screen !== 'game' || this.error)
      return
    const next = destination(r)
    if (!next) return
    this.countDown = false
    this.advanceFailed = false
    this.loading = true
    this.progress = 0
    this.input?.cancel()
    this.changed()
    try {
      if (next.kind === 'original') {
        const hole = await fetchHole(next.place)
        if (this.round !== r) return
        const paused = this.screen !== 'game'
        await this.start(r.mode, [hole], r.players)
        if (paused || document.hidden) this.pause()
      } else {
        await this.setCourse(next.hole, {
          flag: r.mode === 'tour' ? singleFlag(next.hole) : r.index + 2,
          enter: () => {
            if (this.round !== r) return
            nextHole(r, this.course!)
            this.store.remember(next.hole)
            this.persist()
            this.clock.reset()
            this.resetView()
            this.intro()
          },
        })
      }
    } catch {
      // A missing connection must not discard the score or arm a new timer.
      if (this.round !== r) return
      this.course = previous
      this.loading = false
      this.advanceFailed = true
      this.changed()
    }
  }
  handoff() {
    if (!this.round) return
    acceptTurn(this.round)
    this.persist()
    this.resetView()
    this.changed()
  }
  rematch() {
    const r = this.parentRound ?? this.round
    if (!r) return
    if (r.mode === 'test') {
      void this.testDraft(!!current(r).cpu)
      return
    }
    this.parentRound = undefined
    void this.start(r.mode, r.holes, r.players)
  }
  suddenDeath() {
    const r = this.round
    if (!r) return
    const tied = leaders(r)
    if (tied.length < 2) return
    this.parentRound ??= r
    void this.start(
      'playoff',
      [r.holes[r.index]],
      tied.map((i) => r.players[i]),
    )
  }
  toggleFast() {
    this.opponent.fast = !this.opponent.fast
    this.changed()
  }
  async start(
    mode: Mode,
    holes: Hole[],
    players: Player[],
    seed = Math.floor(Math.random() * 4294967296),
    match?: MatchState,
  ) {
    this.setupSequence++
    this.countDown = false
    this.advanceFailed = false
    this.resetReplay()
    this.opponent.cancel()
    this.previewing = false
    this.shareWinner = false
    this.input?.cancel()
    this.sim = undefined
    this.previous = undefined
    this.world?.setTrace([])
    const numbered = ['local', 'tour', 'playoff'].includes(mode)
    const flag =
      (mode === 'online' ? this.onlineFlag : undefined) ??
      (numbered && mode !== 'tour' ? 1 : singleFlag(holes[0]))
    const enter = () => {
      this.setup = undefined
      this.round = createRound(mode, holes, players, this.course!, seed)
      if (match) installState(this.round, match)
      this.screen = 'game'
      if (mode !== 'test' && mode !== 'challenge' && mode !== 'online' && mode !== 'training')
        this.store.remember(holes[0])
      this.persist()
      this.clock.reset()
      this.toast = ''
      this.busy = 0
      this.resetView()
      this.intro()
    }
    if (this.course?.hole !== holes[0] || numbered || this.flagNumber !== flag || this.onlineStarting)
      return this.setCourse(holes[0], {
        flag,
        enter,
        // The library supplies a fresh clone even if the exact same
        // original is still on the GPU behind the menu.
        preview:
          this.onlineStarting || ['setup', 'library', 'home'].includes(this.screen)
            ? this.course
            : undefined,
      })
    // Quick Play on the visible tee keeps its continuous camera transition.
    enter()
    this.changed()
  }
  private intro() {
    this.fly =
      this.round &&
      ['tour', 'local'].includes(this.round.mode) &&
      !this.prefs.reduced &&
      !current(this.round).cpu
        ? 1.95
        : 0
  }
  skipFinish() {
    if (this.screen !== 'game' || this.sim?.outcome !== 'sunk' || !this.transition) return
    this.afterCup = undefined
    this.audio.endSalute()
    this.busy = DT
    this.toastTime = DT
  }
  skipIntro() {
    this.fly = 0
    this.world?.rig.reset()
    this.changed()
  }
  pause() {
    this.countDown = false
    this.intervals?.interrupt()
    if (this.playback) {
      this.playback.paused = true
      this.changed()
    }
    if (this.screen === 'game') {
      this.persist()
      this.screen = 'pause'
      this.input?.cancel()
      this.changed()
    }
  }
  resume() {
    this.screen = 'game'
    this.last = 0
    this.changed()
  }
  escape() {
    if (this.loading) return
    // Leaving an active room requires confirmation, even between tees.
    if (this.screen === 'online' && this.online?.table?.match) return
    if (this.flying && this.screen === 'game' && this.round?.stage === 'ready') {
      this.skipIntro()
      return
    }
    if (this.playback) {
      void this.closeWatch()
      return
    }
    if (
      this.screen === 'replays' ||
      this.screen === 'online' ||
      (this.screen === 'invitation' && !this.loading && !this.invitation?.accepting)
    ) {
      void this.home()
      return
    }
    if (this.screen === 'builder') {
      if (this.builder?.progress === 1 && !this.loading) {
        if (!this.builder.touched) void this.openLibrary()
        else {
          this.builder.confirmLeave = !this.builder.confirmLeave
          this.changed()
        }
      }
      return
    }
    if (this.screen === 'library' && this.arrangement) {
      if (this.pickingHole) {
        this.pickingHole = undefined
        this.changed()
      } else this.closeArrangement()
      return
    }
    if (this.screen === 'pause') this.resume()
    else if (this.screen === 'library' || this.screen === 'setup') void this.home()
    else if (this.screen === 'studio' && this.studio) {
      if (this.studio.lesson) this.studio.leaveLesson()
      else if (this.studio.timing) this.studio.endTiming(false)
      else if (this.studio.survey?.sky) this.studio.endSky(false)
      else if (this.studio.survey?.inView) this.studio.previewShot(false)
      else if (this.studio.survey) this.studio.closeSurvey()
      else if (this.studio.sculpt) this.studio.finishSculpt(false)
      else if (this.studio.landscape) this.studio.finishLandscape(false)
      else if (this.studio.lab) this.studio.closeLab()
      else if (this.studio.sketch?.redraw || this.studio.sketch?.stroke || this.studio.sketch?.moving) {
        this.studio.cancel()
        if (this.studio.sketch.redraw) this.studio.sketch.toggleRedraw()
      } else if (this.studio.sketch) this.studio.finishPath(false)
      else if (this.studio.shapeKey) this.studio.toggleShape()
      else if (this.studio.tool || this.studio.marquee || this.studio.assembly || this.studio.pan)
        this.studio.clearTool()
      else if (this.studio.d.multiple) this.studio.d.select()
      else void this.openLibrary()
    } else if (this.screen === 'settings') {
      this.screen = this.returnScreen
      this.changed()
    } else this.pause()
  }
  resetView() {
    if (this.input?.charge.active || !this.course) return
    this.input?.placeBall(undefined)
    this.view = neutral()
    const b = this.ball
    this.aim =
      b && this.round && active(this.round).strokes ? stance(this.course, b) : this.course.tee.yaw
    this.view.yaw = this.aim
    this.changed()
  }
  cycle() {
    if (this.input?.charge.active) return
    this.input?.placeBall(undefined)
    const mode = this.view.mode === 'shot' ? 'overview' : this.view.mode === 'overview' ? 'top' : 'shot'
    this.view = { ...neutral(), mode, yaw: mode === 'shot' ? this.aim : mode === 'overview' ? 19 : 0 }
    this.changed()
  }
  adjust(dx: number, dy: number, pinch: number, orbit: boolean) {
    if (!this.canHit || this.input?.charge.active) return
    if (orbit) {
      this.view.yaw = normalAngle(this.view.yaw - dx * 0.29)
      this.view.pitch = clamp(this.view.pitch + dy * 0.004, -0.45, 0.64)
      this.view.zoom = clamp(this.view.zoom * pinch, 0.45, 3.8)
    } else {
      this.nudge(dx * 0.208 * this.prefs.sensitivity)
    }
    this.changed()
  }
  nudge(amount: number) {
    if (!this.canHit || this.input?.charge.active) return
    this.aim = normalAngle(this.aim + amount)
    if (this.view.mode === 'shot') this.view.yaw = this.aim
    this.changed()
  }
  putt(power: number, steer = 0) {
    if (
      !this.canHit ||
      !this.round ||
      !this.course ||
      this.input?.charge.active ||
      this.world?.renderer.getContext().isContextLost()
    )
      return
    const shot = { power, yaw: steer ? normalAngle(this.aim + steer) : this.aim, tick: this.round.tick }
    if (this.round.mode === 'online') {
      this.online?.request({ type: 'shoot', match: this.round.id, serial: this.round.serial, shot })
      return
    }
    this.issue(shot)
  }
  private issue(shot: Shot) {
    const r = this.round
    if (!r || !this.course) return
    const s = commit(r, this.course, shot)
    if (!s) return
    this.releaseYaw = !current(r).cpu && this.view.mode === 'shot' ? this.view.yaw : undefined
    if (this.aim !== shot.yaw) {
      this.aim = shot.yaw
      if (this.view.mode === 'shot') this.view.yaw = this.aim
    }
    this.serial = r.serial
    this.sim = s
    this.record(r, s)
    this.persist()
    if (r.mode === 'test' && r.pending) {
      this.testShots.push({ ...r.pending.shot })
      this.testTrail = [{ x: s.ball.x, y: s.ball.y, z: s.ball.z }]
    }
    this.previous = undefined
    if (
      this.prefs.tips &&
      !current(r).cpu &&
      (r.mode !== 'online' || r.turn === this.online?.table?.you)
    )
      this.option('tips', false)
    this.toast = ''
    this.changed()
  }
  private record(r: Round, s: Simulation) {
    this.afterCup = undefined
    this.flight = new Flight()
    this.flight.write(0, s.ball)
    this.snow.begin(r, this.flight)
    this.recording =
      r.mode === 'test' || r.mode === 'challenge' || r.mode === 'training'
        ? undefined
        : new Recorder(this.course!, r, s, this.number)
    this.soundIndex = 0
    this.shotSeat = r.turn
    this.sounds(s)
  }
  private sounds(s: Simulation) {
    const c = this.course!
    const contact = this.flight.impact ? undefined : landfall(c, s)
    if (contact) {
      this.flight.impact = contact
      this.audio.effect(contact.event, c.hole.conditions.place)
    }
    while (this.soundIndex < s.events.length) {
      const e = s.events[this.soundIndex++]
      if (!this.flight.impact) this.audio.effect(replayImpact(c, e), c.hole.conditions.place)
    }
  }
  private endStroke(s: Simulation) {
    const r = this.round!
    const index = r.turn
    const clip = this.recording?.finish(s)
    this.recording = undefined
    if (!settle(r, s, this.serial)) return
    // A resumed legacy stroke may still carry an unsafe pre-shot lie.
    if (s.outcome === 'water' || s.outcome === 'fault' || s.relief) recoverWaitingBalls(r, this.course!)
    if (r.mode === 'online' && this.authoritative) {
      installState(r, this.authoritative)
      this.authoritative = undefined
    }
    this.countDown = !!destination(r)?.automatic && this.prefs.autoNext
    this.persist()
    if (clip) {
      clip.completed = r.stage === 'final'
      const series = r.mode === 'online' ? this.online?.table?.series : undefined
      if (series) {
        // Shot numbering starts over at each tee on the wire, but the
        // archive plays a round (including its playoffs) as a single reel.
        clip.roundId = series.id
        clip.serial += series.offset
        clip.holeIndex = series.index
        if (series.index >= series.holes.length) clip.mode = 'playoff'
        clip.completed = clip.completed && !series.next
      }
      if (r.mode === 'playoff' && this.parentRound) {
        clip.roundId = this.parentRound.id
        const last = this.archive.match(clip.roundId)?.clips.at(-1)
        // Each sudden-death round starts with its own local serial.
        // Append it after regulation play in the parent's recording.
        clip.serial = Math.max(this.parentRound.serial, last?.serial ?? 0) + 1
        clip.holeIndex = Math.max(
          this.parentRound.holes.length,
          (last?.holeIndex ?? -1) + Number(r.serial === 1),
        )
      }
      this.archive.add(clip)
    }
    if (r.mode === 'challenge' && this.challenge) {
      this.attempts.push({
        name: r.players[index].name,
        remaining: distance(nextLie(s), this.course!.cup),
        loss: lossKey(this.flight.impact ? this.flight : s),
        outcome: s.outcome,
      })
      this.world?.setTrace(trace(this.challenge))
      this.view = { ...neutral(), mode: 'overview', yaw: 14 }
    }
    if (r.mode === 'test' && s.outcome === 'sunk')
      this.studio?.d.verify(r.players[index].name, r.seed, this.testShots)
    const t = this.lang
    this.toast =
      s.outcome === 'water'
        ? t[lossKey(this.flight.impact ? this.flight : s)]
        : s.outcome === 'fault'
          ? t.fault
          : r.seats[index].max
            ? t.limit
            : s.outcome === 'sunk'
              ? r.seats[index].strokes === 1
                ? t.ace
                : t.sunk
              : s.relief
                ? t.freeDrop
                : ''
    this.busy =
      s.outcome === 'sunk'
        ? this.showEffects
          ? afterglow
          : 0.69
        : s.outcome === 'water'
          ? this.showEffects
            ? rippleTime
            : 0.61
          : s.relief
            ? 0.52
            : 0.24
    const sameTurn = r.stage === 'ready' && r.turn === index
    if (!sameTurn && this.toast && s.outcome !== 'sunk') this.busy = 1.45
    this.toastTime = sameTurn ? 1.96 : this.busy
    if (
      clip &&
      r.mode !== 'online' &&
      s.outcome === 'sunk' &&
      this.prefs.autoReplay &&
      !this.prefs.reduced &&
      !(clip.player.cpu && this.opponent.fast)
    ) {
      // The cup event has already been scored. Let the live view finish
      // before cutting to the rim for the instant replay.
      if (this.showEffects) this.afterCup = clip
      else void this.watch(clip, true)
    }
    this.changed()
  }
  get transition() {
    return this.busy > 0
  }
  private advance = (): void | false => {
    if ((this.screen !== 'game' && !this.onlineMenu) || !this.round || !this.course) return
    const r = this.round
    // Keep scenery in flight during a flyover, a computer's planning
    // pause and the end of a shot. Only tick (wind, obstacles and ball)
    // needs to wait. The recorded shot still starts at this scene time.
    if (r.stage === 'ready' || r.stage === 'moving' || this.busy > 0) r.seconds += DT
    if (this.flying && r.stage === 'ready') {
      this.fly = Math.max(0, this.fly - DT)
      if (!this.flying) {
        this.changed()
        return false
      }
      return
    }
    if (this.toastTime > 0 && (this.toastTime -= DT) <= 0) {
      this.toast = ''
      this.changed()
    }
    if (this.busy > 0) {
      this.busy -= DT
      if (
        this.showEffects &&
        this.busy > 0 &&
        this.sim?.outcome === 'sunk' &&
        !(r.players[this.shotSeat].cpu && this.opponent.fast)
      )
        this.audio.salute(this.flight.coast, this.flight.coast + DT)
      this.flight.coast += DT
      if (this.busy <= 0) {
        this.audio.endSalute()
        if (this.afterCup && this.sim?.outcome === 'sunk') {
          const clip = this.afterCup
          this.afterCup = undefined
          void this.watch(clip, true)
          return false
        }
        // A recovery or a seat change teleports to another legal lie. Do
        // not expose a draggable ball travelling back through the water.
        const teleport =
          this.sim?.outcome === 'water' ||
          this.sim?.outcome === 'fault' ||
          !!this.sim?.relief ||
          this.shotSeat !== r.turn
        this.sim = undefined
        this.previous = undefined
        if (!this.challenge) this.resetView()
        if (teleport) this.world?.rig.reset()
        this.changed()
        return false
      }
      return
    }
    if (r.stage !== 'ready' && r.stage !== 'moving') return
    if (r.stage === 'ready' && current(r).cpu) {
      this.opponent.start(r, this.course, (yaw) => {
        this.aim = yaw
        if (this.view.mode === 'shot') this.view.yaw = yaw
        this.changed()
      })
      if (this.opponent.planning && r.tick >= this.opponent.waitingTick) return
      const shot = this.opponent.release(r.tick)
      if (shot) {
        this.issue(shot)
        return
      }
    }
    if (r.mode === 'challenge' && r.stage === 'ready') return
    if (r.stage === 'ready') {
      if (r.mode === 'online' && this.online?.pending) return
      r.tick++
      return
    }
    const s = this.sim
    if (!s) return
    this.previous = { ...s.ball, q: [...s.ball.q] }
    step(this.course, s)
    this.flight.write(s.age, s.ball)
    this.recording?.append(s)
    this.sounds(s)
    if (r.mode === 'test' && s.age % 3 === 0)
      this.testTrail.push({ x: s.ball.x, y: s.ball.y, z: s.ball.z })
    r.tick = s.tick
    if (s.outcome !== 'moving') this.endStroke(s)
  }
  // Read the resolved WebGL buffer in the drawing task. The PNG has the
  // same field of view as the editor and no overlaid buttons or guides.
  takePhoto() {
    const survey = this.studio?.survey
    if (!survey?.inView || !this.world || !this.course) return
    const name = this.course.hole.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'NEXTGEN PUTT'
    const fail = () => {
      survey.photoError = true
      this.changed()
    }
    try {
      survey.photoError = false
      this.render(0, true, true)
      this.world.canvas.toBlob((blob) => {
        if (!blob) return fail()
        try {
          downloadFile(name + '.png', blob)
        } catch {
          fail()
        }
      }, 'image/png')
    } catch {
      fail()
    }
  }
  private get stillMenu() {
    return (
      this.screen === 'library' ||
      this.screen === 'online' ||
      this.screen === 'settings' ||
      this.screen === 'pause' ||
      this.screen === 'replays'
    )
  }
  private render(dt: number, drawWorld: boolean, photo = false, observed = dt) {
    const c = this.course,
      r = this.round,
      b = this.ball
    if (!c || !b || !this.world) return
    this.world.particleMode = this.prefs.particles
    this.world.shafts = this.prefs.shafts
    this.world.motionBlur = this.prefs.motionBlur
    if (!this.stillMenu) this.stillBackdrop = undefined
    const env = c.hole.conditions
    if (this.playback) {
      const { ball, time } = this.playback.state
      const { clip, camera } = this.playback
      const yaw = camera === 'cup' ? direction(clip.from, c.cup) : clip.shot.yaw
      const reduced = this.prefs.reduced
      this.audio.update(
        env,
        time,
        ball,
        this.prefs,
        this.playback.paused ||
          (this.playback.done &&
            (!this.showEffects || clip.outcome !== 'sunk' || this.playback.coast > afterglow)),
        yaw,
      )
      this.world.draw(
        {
          ball,
          playbackRate: this.playback.rate,
          snow: this.snow.replay(this.playback, this.archive, r),
          time: { ...time, reduced },
          view: {
            ...neutral(),
            yaw,
            mode: camera,
            focus: ball,
            reduced,
            seconds: time.seconds,
            chase:
              this.prefs.chase && camera === 'shot'
                ? { track: clip, cursor: this.playback.cursor }
                : undefined,
            locked: false,
            offsetY: camera === 'shot' ? 0.148 : 0.044,
          },
          style: clip.player,
          motion: this.showEffects
            ? {
                track: clip,
                contacts: clip,
                cursor: this.playback.cursor + this.playback.coast / DT,
                cup:
                  !this.playback.instant && this.playback.done && clip.outcome === 'sunk'
                    ? this.playback.coast
                    : undefined,
              }
            : undefined,
          hidden: this.playback.done && clip.outcome === 'sunk',
          entry:
            clip.outcome === 'water' &&
            (this.playback.done || (clip.impact && this.playback.cursor >= clip.impact.frame))
              ? immerse(
                  c,
                  clip,
                  this.playback.coast + (this.playback.cursor - clip.length) * DT,
                  this.showEffects,
                )
              : undefined,
          guide: 'off',
          aim: yaw,
          ghosts: [],
          hidePole: camera === 'cup' || distance(ball, c.cup) < 2,
        },
        dt,
        observed,
      )
      return
    }
    const seconds = r?.seconds ?? this.previewTime
    const sunTime =
      r?.mode === 'challenge' && this.challenge
        ? this.challenge.seconds + (this.sim?.age ?? 0) * DT
        : seconds
    const clock = this.sim?.tick ?? r?.tick ?? this.previewTime / DT
    const interp =
      this.previous && this.sim?.outcome === 'moving'
        ? interpolateBall(this.previous, b, this.fraction)
        : b
    let mode: CameraMode = r
      ? this.view.mode
      : this.screen === 'setup' || this.screen === 'invitation'
        ? 'preview'
        : 'menu'
    const incoming =
      this.sim?.outcome === 'moving' && this.sim.age > 32 && mode === 'shot' && !this.prefs.reduced
    const scored = this.sim?.outcome === 'sunk'
    this.closeup = scored
      ? this.closeup && mode === 'shot'
      : !!incoming && cupView(this.closeup, this.remaining, Math.hypot(b.vx, b.vz))
    if (this.closeup) mode = 'cup'
    const focus = mode === 'top' || mode === 'overview' ? midPoint(c) : scored ? c.cup : interp
    // Keep the first metre aligned with the drawn line. A sudden swivel
    // at pointer-up makes a perfectly straight putt appear to veer away.
    const launch = this.sim?.outcome === 'moving' && mode === 'shot' ? this.releaseYaw : undefined
    const ease = launch === undefined ? 1 : clamp(((this.sim?.age ?? 0) - 18) / 52, 0, 1)
    const yaw =
      launch === undefined || ease === 1
        ? this.view.yaw
        : launch + normalAngle(this.view.yaw - launch) * ease * ease * (3 - 2 * ease)
    const motion = this.sim
      ? this.flight.live(this.sim.outcome === 'moving', scored, this.fraction, this.sim)
      : undefined
    const frame: Frame = {
      time: {
        seconds,
        tick: clock,
        wind: this.wind,
        daylight: r ? daylightAt(env, sunTime) : env.daylight,
        reduced: this.prefs.reduced,
      },
      view: {
        ...this.view,
        yaw,
        mode,
        seconds,
        focus,
        fly: this.fly / 1.95,
        area: r ? this.area : undefined,
        menuTop: this.menuTop,
        chase: this.prefs.chase && mode === 'shot' ? motion : undefined,
        locked:
          // A fast key press after changing views can arrive before the ball
          // is in frame. Only a pointer drag needs a fixed camera.
          (!!this.input?.charge.active && !this.input.charge.keyboard) ||
          (launch !== undefined &&
            ease === 0 &&
            !!r?.pending &&
            distance(r.pending.from, interp) < 0.25),
        reduced: this.prefs.reduced,
      },
      waitingTurn:
        r?.mode === 'online' &&
        r.stage === 'ready' &&
        !this.sim &&
        !this.flying &&
        r.turn !== this.online?.table?.you &&
        this.screen === 'game'
          ? r.serial
          : undefined,
      style: r ? r.players[this.displayTurn] : classic,
      ball: interp,
      motion: this.showEffects ? motion : undefined,
      snow: r ? this.snow.live(r, motion?.cursor) : undefined,
      hidden: scored,
      entry:
        this.sim?.outcome === 'water' || (this.sim?.outcome === 'moving' && this.flight.impact)
          ? immerse(c, this.flight, this.flight.coast, this.showEffects)
          : undefined,
      guide: this.canHit ? this.prefs.assist : 'off',
      aim: this.heading,
      meter:
        this.canHit && (this.input?.charge.active || this.prefs.controls === 'set')
          ? this.power
          : undefined,
      pull: this.input?.charge.pull,
      ghosts: [],
    }
    if (r) {
      if (this.prefs.ghosts)
        frame.ghosts = r.seats.flatMap((seat, i) =>
          i === this.displayTurn || seat.done || distance(seat.ball, interp) < 0.14
            ? []
            : [{ position: seat.ball, style: r.players[i] }],
        )
      if (current(r).cpu && r.stage === 'ready' && this.opponent.preview) frame.guide = 'line'
    } else if (this.screen === 'setup' && this.setup)
      frame.style = this.setup.players[this.setup.focus] ?? classic
    if (this.screen === 'invitation' && this.invitation?.area) {
      frame.view = {
        ...frame.view,
        mode: 'overview',
        focus: midPoint(c),
        area: this.invitation.area,
        yaw: -20 + (this.prefs.reduced ? 0 : Math.sin(seconds * 0.173) * 15),
      }
    }
    if (this.screen === 'builder' && this.builder) {
      frame.view = this.builder.view(c, interp, seconds)
      frame.hidden = false
    }
    if (this.screen === 'studio' && this.studio) {
      frame.view = this.studio.view(seconds, photo)
      frame.preview = this.studio.forecast
      frame.omit = this.studio.omitted
      frame.grid = this.studio.d.grid
      frame.hidden = this.studio.lesson !== 'review'
      frame.hidePole = !this.studio.d.view.inspect
      frame.time.hideScenery = !this.studio.showScenery
      frame.time.targeting = this.studio.targeting
      frame.time.reduced = !this.studio.d.view.inspect || this.prefs.reduced
      const survey = this.studio.survey
      if (survey?.inView) {
        const { floor } = survey.at
        frame.ball = { ...frame.ball, ...frame.view.focus }
        frame.aim = survey.heading
        frame.hidden =
          !survey.showBall || !floor || floor.surface === 'water' || distance(frame.ball, c.cup) < 0.16
        frame.hidePole = false
        frame.time.daylight = survey.sunlight
        if (survey.sky) Object.assign(frame.time, survey.sky.sample)
        frame.time.reduced = this.prefs.reduced
      }
      this.studio.animalTime = frame.time.reduced ? 0 : frame.time.seconds
      const timing = this.studio.timing
      if (timing?.scenic) {
        frame.time.animalTime = timing.time
        frame.time.drives = timing.drives
      } else if (timing) {
        frame.time.tick = timing.time / DT
        frame.time.phases = timing.phases
        frame.time.drives = timing.drives
      }
      const study = this.studio.lab?.state
      if (study) {
        frame.ball = study.ball
        frame.hidden = false
        frame.time = { ...study.time, reduced: this.prefs.reduced, hideScenery: frame.time.hideScenery }
      }
    }
    this.audio.update(
      env,
      frame.time,
      this.screen === 'settings' && this.sim ? { ...frame.ball, vx: 0, vy: 0, vz: 0 } : frame.ball,
      this.prefs,
      isShowing() ||
        this.screen === 'pause' ||
        !!this.studio?.lab ||
        (r?.stage === 'handoff' && !this.transition),
      this.view.yaw,
      this.canHit && !!this.input?.charge.active,
      this.menuMusic,
    )
    if (drawWorld) {
      if (this.world.draw(frame, dt, observed) && this.stillMenu) this.stillBackdrop = c
    }
    if (this.canHit && this.input?.grip) this.input.placeBall(this.world.handle(interp, frame.aim))
    if (this.screen === 'studio') this.studio?.draw()
  }
  private frame = (now: number) => {
    if (this.closed) return
    this.raf = requestAnimationFrame(this.frame)
    const elapsed = this.last ? Math.min(1, Math.max(0, (now - this.last) / 1000)) : 0
    this.last = now
    const waitingForPlayers =
      this.round?.mode === 'online' && this.online?.table?.players.some((p) => !p.left && !p.ready)
    if (this.error || this.lost || document.hidden || this.loading || waitingForPlayers) {
      this.presentation.reset()
      this.intervals?.interrupt()
      if (this.error || this.lost) this.audio.quiet()
      return
    }
    // setCourse has already submitted the opening frame and awaited its GPU fence.
    // Leave the decoder the available frame budget while the native movie covers it.
    if (isShowing()) {
      this.audio.quiet()
      this.intervals?.interrupt()
      return
    }
    const playing = this.screen === 'game' || this.onlineMenu
    const dt = playing || this.playback ? this.presentation.advance(elapsed) : elapsed
    if (this.screen === 'studio') {
      this.studio?.lab?.advance(dt)
      this.studio?.timing?.advance(dt)
      if (this.studio?.survey?.sky?.advance(dt)) this.changed()
    }
    if (this.intervals) {
      const phase = this.round?.stage
      if (
        this.screen === 'game' &&
        !this.flying &&
        !this.transition &&
        this.world &&
        this.course &&
        (phase === 'ready' || phase === 'moving')
      ) {
        const { canvas, stats } = this.world
        this.intervals.observe(now, {
          phase,
          place: this.course.hole.conditions.place,
          quality: this.prefs.quality,
          detail: stats.detail,
          width: canvas.width,
          height: canvas.height,
          viewportWidth: innerWidth,
          viewportHeight: innerHeight,
          dpr: devicePixelRatio,
        })
      } else this.intervals.interrupt()
    }
    this.input?.tick(dt)
    if (!this.round && !this.playback) this.previewTime += dt
    if (this.playback) {
      const from = this.playback.coast
      const finish = this.playback.advance(Math.min(dt, 0.25), (e) =>
        this.audio.effect(replayImpact(this.course!, e), this.playback!.clip.hole.conditions.place),
      )
      if (this.showEffects && !this.playback.instant && this.playback.clip.outcome === 'sunk')
        this.audio.salute(from, this.playback.coast)
      if (finish) {
        void this.closeWatch()
        return
      }
      const next = this.playback.advanceTo
      if (next !== undefined) {
        void this.skipTo(next)
        return
      }
    }
    if (this.round?.mode === 'online') this.syncOnlineRound()
    if (playing) {
      const fast = this.round?.players[this.displayTurn].cpu && this.opponent.fast
      this.fraction = this.clock.advance(dt * (fast ? 4 : 1), this.advance)
      // The result starts this browser's own countdown. An open menu
      // cannot leave everyone else waiting for an acknowledgement.
      if (this.onlineMenu && this.round?.stage === 'final' && !this.transition) this.resume()
    }
    const staticPage =
      this.stillMenu ||
      (this.screen === 'game' &&
        !this.transition &&
        !!this.round &&
        ['final', 'score', 'handoff'].includes(this.round.stage)) ||
      (this.screen === 'studio' && !this.studio?.d.view.inspect && !this.studio?.survey?.inView)
    const changed =
      this.stageAction !== this.revision || (this.screen === 'studio' && !!this.studio?.needsFrame)
    if (!staticPage || changed || now - this.lastStageRender > 270) {
      this.stageAction = this.revision
      this.lastStageRender = now
      // Keep audio and HTML responsive, even if a single draw exceeds the
      // refresh interval on a software renderer. Refresh the covered scene
      // only at entry and on resize, quality change, restore or course change.
      this.render(
        Math.min(0.2, dt),
        !this.stillMenu || this.stillBackdrop !== this.course,
        false,
        Math.min(0.2, elapsed),
      )
    }
    if (!staticPage && (this.screen === 'game' || this.playback) && now - this.refresh > 80) {
      this.refresh = now
      this.changed()
    }
  }
}
