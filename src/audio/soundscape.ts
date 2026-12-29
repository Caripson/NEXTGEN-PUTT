import { weatherFor } from '../course/weather'
import { DEG, clamp, seeded, type Conditions, type Place, type Surface } from '../course/model'
import { speedOf, type Ball, type PhysicsEvent } from '../simulation/physics'
import type { Preferences } from '../storage/preferences'
import { ambienceGain, windLevel } from './mix'
import { Recordings } from './recordings'
import type { Wind } from '../render/types'
import { shells } from '../replay/flight'

type Climate = { seconds: number; wind: Wind }
type Channel = {
  source: AudioBufferSourceNode
  filter: BiquadFilterNode
  level: GainNode
  pan: StereoPannerNode
}
const roll: Record<Surface, [number, number]> = {
  felt: [276, 0.1],
  wood: [427, 0.085],
  stone: [643, 0.07],
  sand: [1461, 0.058],
  rough: [524, 0.131],
}
// Band centre, base level and swell period. The synthesized bed plays underneath the selected local recording.
const landscape: Record<Place, [number, number, number]> = {
  tylosand: [1030, 0.104, 6.7],
  stockholm: [657, 0.064, 4.7],
  vik: [1024, 0.112, 3.8],
  kinderdijk: [486, 0.056, 6],
  madeira: [819, 0.087, 8.2],
  wadi: [338, 0.052, 5.1],
  kyoto: [2169, 0.049, 4.3],
  singapore: [187, 0.096, 9.3],
  krabi: [899, 0.074, 5.67],
  giza: [415, 0.043, 7.19],
  cenote: [1354, 0.055, 8.52],
  bagan: [384, 0.046, 8.35],
  waitomo: [213, 0.043, 9.23],
  bled: [1190, 0.055, 7.9],
  lofoten: [468, 0.064, 8.6],
  tokyo: [246, 0.077, 6.65],
  rio: [893, 0.092, 6.9],
  highlands: [751, 0.076, 5.27],
}
function fade(param: AudioParam, target: number, t: number, duration = 0.06) {
  param.setTargetAtTime(target, t, duration)
}
/** The graph and its local sample bank are created inside the first user gesture. */
export class Soundscape {
  constructor(private withRecordings = true) {}
  private recordings?: Recordings
  private ac?: AudioContext
  private noise?: AudioBuffer
  private effects?: GainNode
  private ambient?: GainNode
  private celebration?: GainNode
  private roll?: Channel
  private wind?: Channel
  private bed?: Channel
  private stop = new AbortController()
  private held = false
  private place?: Place
  private next = 0
  private last = -1
  private random = seeded(18147)
  private unlock = (event: Event) => {
    // Following the guide is a navigation, not an audio gesture. Opening a
    // fresh device just as WebKit tears down this document can race pagehide.
    if (event.target instanceof Element && event.target.closest('a[href]')) return
    if (
      event instanceof KeyboardEvent &&
      ['Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(event.key)
    )
      return
    this.open()
  }
  private open(initial?: AudioContext) {
    try {
      if (!this.ac) {
        if (!window.AudioContext) return
        const ac = (this.ac = initial ?? new AudioContext({ latencyHint: 'interactive' }))
        const limiter = ac.createDynamicsCompressor()
        limiter.threshold.value = -13
        limiter.ratio.value = 4
        limiter.connect(ac.destination)
        this.effects = ac.createGain()
        this.ambient = ac.createGain()
        this.effects.gain.value = this.ambient.gain.value = 0
        this.effects.connect(limiter)
        this.ambient.connect(limiter)
        if (this.withRecordings)
          this.recordings = new Recordings(ac, this.effects, this.ambient, limiter)
        const clip = (this.noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 3.79), ac.sampleRate))
        const samples = clip.getChannelData(0)
        const rnd = seeded(756521)
        for (let i = 0; i < samples.length; i++) samples[i] = rnd() * 2 - 1
        this.wind = this.channel(this.ambient, 'bandpass', 0.78)
        this.roll = this.channel(this.effects, 'bandpass', 1.25)
        this.bed = this.channel(this.ambient, 'lowpass', 0.54)
      }
      if (this.ac.state !== 'running') void this.ac.resume().catch(() => {})
    } catch {
      this.dispose()
    }
  }
  prepareMenu(prefs: Preferences) {
    this.recordings?.prime(prefs)
  }
  listen(context?: AudioContext) {
    if (context) this.open(context)
    const signal = this.stop.signal
    for (const action of ['pointerdown', 'keydown', 'touchend', 'click'])
      window.addEventListener(action, this.unlock, { signal, capture: true, passive: true })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.suspend()
        else if (this.ac) void this.ac.resume().catch(() => {})
      },
      { signal },
    )
    window.addEventListener('pagehide', () => this.suspend(), { signal })
  }
  /** Silence a stranded rolling sound if a scene or the WebGL context is lost. */
  quiet() {
    if (!this.ac || this.held) return
    this.held = true
    const t = this.ac.currentTime
    fade(this.ambient!.gain, 0, t, 0.054)
    fade(this.effects!.gain, 0, t, 0.024)
    this.endSalute()
    this.recordings?.quiet()
  }
  private suspend() {
    if (this.ac) void this.ac.suspend().catch(() => {})
  }
  private channel(bus: AudioNode, type: BiquadFilterType, q: number): Channel {
    const ac = this.ac!,
      source = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    const level = ac.createGain(),
      pan = ac.createStereoPanner()
    source.buffer = this.noise!
    source.loop = true
    filter.type = type
    filter.Q.value = q
    level.gain.value = 0
    source.connect(filter).connect(level).connect(pan).connect(bus)
    source.start(0, this.random() * 3)
    return { source, filter, level, pan }
  }
  /** Short resonant modes for solid impacts, engine noise and wildlife calls. */
  private resonator(
    bus: AudioNode,
    freq: number,
    end: number,
    vol: number,
    duration: number,
    pan = 0,
    delay = 0,
    attack = 0.001,
    type: OscillatorType = 'sine',
  ) {
    const ac = this.ac!,
      t = ac.currentTime + delay,
      src = ac.createOscillator(),
      level = ac.createGain(),
      out = ac.createStereoPanner()
    src.type = type
    src.frequency.setValueAtTime(freq, t)
    src.frequency.exponentialRampToValueAtTime(end, t + duration)
    out.pan.value = clamp(pan, -1, 1)
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(vol, t + attack)
    level.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    src.connect(level).connect(out).connect(bus)
    src.start(t)
    src.stop(t + duration + 0.01)
  }
  private burst(
    bus: AudioNode,
    freq: number,
    vol: number,
    duration: number,
    pan = 0,
    delay = 0,
    attack = 0.002,
  ) {
    const ac = this.ac!,
      t = ac.currentTime + delay,
      src = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    const level = ac.createGain(),
      out = ac.createStereoPanner()
    src.buffer = this.noise!
    src.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.1
    out.pan.value = clamp(pan, -1, 1)
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(vol, t + attack)
    level.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    src.connect(filter).connect(level).connect(out).connect(bus)
    src.start(t, this.random() * 2.9)
    src.stop(t + duration + 0.014)
  }
  endSalute() {
    if (!this.ac || !this.celebration) return
    this.celebration.gain.setTargetAtTime(0, this.ac.currentTime, 0.017)
    this.celebration = undefined
  }
  /** Cross cue times on the presentation clock, not a delayed callback.
   * Pausing a round or skipping its finish cannot trigger the next shell. */
  salute(from: number, until: number) {
    if (!this.ac || !this.effects || this.ac.state !== 'running' || until <= from) return
    if (!this.celebration) {
      this.celebration = this.ac.createGain()
      this.celebration.connect(this.effects)
    }
    const bus = this.celebration
    if (from < 0.255 && until >= 0.255) this.recordings?.salute('gallery', bus, 0)
    for (const s of shells) {
      if (from < s.launch && s.launch <= until) {
        this.burst(bus, 2310, 0.068, 0.36, s.pan * 0.6, 0, 0.074)
        this.resonator(bus, 633, 1250, 0.019, 0.34, s.pan, 0.017, 0.081)
      }
      if (from < s.burst && s.burst <= until) {
        const big = !s.pan
        const recorded = this.recordings?.salute('firework', bus, s.pan)
        if (big) this.recordings?.salute('shower', bus, 0)
        const layer = recorded ? 0.52 : 1
        this.resonator(bus, big ? 137 : 186, big ? 48 : 71, layer * (big ? 0.172 : 0.108), 0.43, s.pan)
        this.burst(bus, big ? 276 : 451, layer * 0.28, 0.53, s.pan)
        this.burst(bus, 2060, layer * 0.131, 0.21, s.pan)
        // Short, independently panned crackles in the falling tails.
        for (let i = 0; i < (big ? 11 : 6); i++) {
          const u = (i * 0.618034 + 0.2) % 1
          this.burst(
            bus,
            2530 + u * 3840,
            0.058 - u * 0.022,
            0.029 + 0.033 * u,
            s.pan + u * 0.53 - 0.26,
            0.04 + i * 0.038 + u * 0.038,
          )
        }
      }
    }
  }
  effect(e: PhysicsEvent, place: Place) {
    const bus = this.effects
    if (!this.ac || !bus || this.ac.state !== 'running') return
    const amount = clamp(Math.sqrt(e.energy / 7), 0.12, 1)
    const pan = clamp(e.x / 12, -0.63, 0.63)
    this.recordings?.effect(e, amount, pan)
    const tap = (f: number, level: number, delay = 0) => {
      this.resonator(bus, f, f * 0.72, 0.19 * level, 0.134, pan, delay)
      this.resonator(bus, f * 3.04, f * 2.7, 0.063 * level, 0.048, pan, delay)
      this.burst(bus, 3200, 0.29 * level, 0.068, pan, delay)
      if (place === 'wadi' || place === 'cenote' || place === 'waitomo')
        for (let j = 1; j <= 3; j++)
          this.resonator(
            bus,
            f * 0.86,
            f * 0.74,
            level * 0.15 * 0.43 ** j,
            0.24,
            pan * (j % 2 ? -1 : 1),
            delay + 0.113 * j,
            0.012,
          )
    }
    switch (e.kind) {
      case 'hit':
        tap(613 + 275 * amount, 0.46 + 0.7 * amount)
        break
      case 'bank':
        tap(
          e.material === 'wood'
            ? 384
            : e.material === 'stone'
              ? 732
              : e.material === 'brass'
                ? 1196
                : 223,
          amount,
        )
        if (e.material === 'brass') this.resonator(bus, 3247, 3182, 0.022 * amount, 0.36, pan)
        break
      case 'out':
      case 'land':
        if (e.material === 'sand') {
          this.resonator(bus, 181, 73, 0.19 * amount, 0.127, pan)
          this.burst(bus, 476, amount * 0.37, 0.103, pan)
          this.burst(bus, 4500, amount * 0.22, 0.16, pan, 0.012)
          break
        }
        tap(e.material === 'stone' ? 652 : 237, amount * 0.79)
        this.burst(bus, 900, amount * 0.36, 0.13, pan)
        break
      case 'lip':
        tap(891, 0.34 * amount)
        break
      case 'cup':
        tap(528, 0.62)
        this.resonator(bus, 332, 209, 0.126, 0.32, pan, 0.012)
        tap(1275, 0.73, 0.053)
        tap(629, 0.53, 0.127)
        tap(734, 0.36, 0.19)
        this.burst(bus, 1536, 0.134, 0.16, pan, 0.094)
        break
      case 'splash':
        this.burst(bus, 612, 0.18 + 0.32 * amount, 0.72, pan, 0, 0.026)
        this.burst(bus, 2994, 0.08 + 0.13 * amount, 0.81, pan, 0.045, 0.086)
        for (let j = 0; j < 12; j++) {
          const f = 330 + this.random() * 1198
          this.resonator(
            bus,
            f,
            f * 2,
            0.035,
            0.15,
            pan + 0.22 * Math.sin(j),
            0.13 + this.random() * 0.32,
            0.006,
          )
        }
    }
  }
  private detail(place: Place, pan: number) {
    const bus = this.ambient!,
      rnd = this.random
    switch (place) {
      case 'tylosand':
        for (let i = 0; i < 3; i++) {
          this.resonator(bus, 1340 + i * 53, 1960, 0.034, 0.38, pan, i * 0.34, 0.13)
          this.resonator(bus, 1820, 932, 0.029, 0.48, pan, i * 0.34 + 0.126, 0.062)
        }
        return 9 + rnd() * 7
      case 'vik':
        this.burst(bus, 2800, 0.102, 1, pan, 0, 0.14)
        for (let i = 0; i < 5; i++) this.burst(bus, 390 + i * 46, 0.22, 0.11, pan, 0.087 * i)
        return 1.8 + rnd() * 2.6
      case 'stockholm':
      case 'krabi': {
        const f = place === 'krabi' ? 71 : 47
        for (let i = 0; i < 4; i++)
          this.resonator(
            bus,
            f * (1 + i),
            f * (0.79 + i),
            0.047 / (i + 1),
            6.1,
            pan,
            0.021 * i,
            1.34,
            'triangle',
          )
        this.burst(bus, 546, 0.16, 5.33, pan, 1, 1.66)
        if (place === 'stockholm') this.resonator(bus, 336, 331, 0.043, 2.1, pan, 1, 0.22)
        else
          for (let j = 0; j < 3; j++)
            this.resonator(bus, 2520, 3160, 0.014, 0.23, -pan, 3.44 + j * 0.16, 0.056)
        return 10 + rnd() * 6
      }
      case 'kinderdijk':
        this.resonator(bus, 226, 378, 0.041, 0.44, pan, 0, 0.033, 'triangle')
        this.burst(bus, 216, 0.2, 0.26, pan, 0.038)
        this.resonator(bus, 139, 92, 0.074, 0.18, pan, 0.24)
        return 1.58
      case 'madeira':
        this.burst(bus, 1737, 0.088, 3.78, pan, 0.05, 1.37)
        for (let i = 0; i < 4; i++)
          this.resonator(bus, 2810 + 410 * rnd(), 2303, 0.014, 0.286, -pan, 0.113 * i, 0.032)
        return 5.2 + rnd() * 5
      case 'wadi':
        this.burst(bus, 226, 0.29, 5.76, pan, 0.23, 1.32)
        this.resonator(bus, 158, 183, 0.024, 4.19, -pan, 0, 1.38)
        return 5 + rnd() * 4
      case 'kyoto':
        for (let i = 0; i < 12; i++) {
          const f = 931 + 600 * rnd()
          this.resonator(bus, f, f * 1.72, 0.013, 0.081, pan * 0.84, rnd() * 1.28, 0.006)
        }
        return 1.12 + rnd() * 0.27
      case 'giza':
        // Wind running over the dune, followed by two short reed rustles.
        this.burst(bus, 382, 0.184, 3.8, pan, 0, 0.92)
        this.burst(bus, 2450, 0.052, 0.7, -pan, 1.1, 0.24)
        this.burst(bus, 3580, 0.061, 0.55, -pan, 1.87, 0.15)
        return 3.8 + rnd() * 3
      case 'cenote': {
        // Droplet, bubble and damped reflections from the opposite wall.
        const f = 780 + rnd() * 453
        for (let i = 0; i < 5; i++) {
          const echo = 0.49 ** i,
            delay = 0.103 * i
          this.burst(bus, 2903, 0.127 * echo, 0.044, pan, delay)
          this.resonator(bus, f, 1.85 * f, 0.052 * echo, 0.134, i % 2 ? -pan : pan, delay + 0.01, 0.004)
          this.resonator(bus, f * 0.52, 0.789 * f, 0.017 * echo, 0.172, -pan, delay + 0.044, 0.022)
        }
        return 0.72 + rnd() * 1.35
      }
      case 'highlands':
        this.burst(bus, 228, 0.212, 2.4, pan, 0.05, 1)
        this.burst(bus, 1731, 0.083, 3.2, -pan, 0.73, 0.68)
        if (rnd() > 0.45) {
          this.resonator(bus, 1210, 1560, 0.022, 0.38, pan, 2.68, 0.09)
          this.resonator(bus, 1480, 815, 0.021, 0.63, pan, 2.92, 0.17)
        }
        return 4.12 + rnd() * 2.2
      case 'bagan':
        // Warm gust through the palms, then a dove calling in the distance.
        this.burst(bus, 2012, 0.054, 2.4, -pan, 0, 0.74)
        for (let i = 0; i < 3; i++)
          this.resonator(bus, 432, 386 - i * 18, 0.017, 0.32, pan, 1.3 + i * 0.41, 0.1)
        return 6 + rnd() * 7
      case 'waitomo': {
        const f = 1230 + rnd() * 480
        for (let i = 0; i < 6; i++)
          this.resonator(
            bus,
            f * 0.65,
            f,
            0.038 * 0.58 ** i,
            0.159,
            i % 2 ? pan : -pan,
            i * 0.17,
            0.012,
          )
        return 3 + rnd() * 4
      }
      case 'bled':
        for (let i = 0; i < 2; i++) {
          this.burst(bus, 1450, 0.077, 0.72, pan, i * 1.72, 0.142)
          this.burst(bus, 548, 0.08, 0.54, pan, i * 1.72 + 0.38, 0.086)
        }
        return 5 + rnd() * 4
      case 'lofoten':
        this.burst(bus, 237, 0.134, 3.8, pan, 0, 0.71)
        this.resonator(bus, 287, 156, 0.024, 1.27, -pan, 1.7, 0.23)
        return 4.1 + rnd() * 4
      case 'tokyo':
        this.burst(bus, 611, 0.065, 2.74, pan, 0.41, 0.83)
        this.resonator(bus, 184, 113, 0.023, 3.9, -pan, 0.08, 1.43)
        return 3 + rnd() * 4
      case 'rio':
        for (let i = 0; i < 4; i++)
          this.resonator(bus, 2014 - i * 124, 2745 - i * 190, 0.016, 0.117, pan, 0.215 * i, 0.028)
        this.burst(bus, 623, 0.126, 3.4, -pan, 0.88, 1.11)
        return 4 + rnd() * 4
      case 'singapore':
        this.resonator(bus, 109, 66, 0.033, 4, pan, 0.01, 0.87, 'triangle')
        this.burst(bus, 971, 0.054, 3.12, -pan, 0.21, 0.76)
        return 1.2 + rnd() * 3
    }
  }
  update(
    env: Conditions,
    climate: Climate,
    ball: Ball,
    prefs: Preferences,
    paused: boolean,
    yaw: number,
    aiming = false,
    menu = false,
  ) {
    const ac = this.ac
    if (!ac || ac.state !== 'running') return
    const now = ac.currentTime
    if (now - this.last < 0.029) return
    this.last = now
    this.held = false
    const { seconds, wind } = climate
    const active = paused || prefs.muted ? 0 : 1
    if (!active || !prefs.effects || !prefs.shotEffects || prefs.reduced) this.endSalute()
    const mix = ambienceGain(
      prefs.ambient,
      this.recordings?.musicPlaying ? prefs.music : 0,
      aiming || speedOf(ball) > 0.01,
    )
    fade(this.ambient!.gain, active * mix, now)
    fade(this.effects!.gain, active * prefs.effects, now, 0.022)
    const { place } = env
    if (place !== this.place) {
      this.place = place
      this.next = now + 0.34
    }
    const [freq, amount, period] = landscape[place],
      wave = 0.5 - 0.5 * Math.cos((seconds * Math.PI * 2) / period)
    const bed = this.bed!,
      breeze = this.wind!,
      rollSound = this.roll!
    const weather = weatherFor(env)
    const rain = weather === 'rain'
    const sand = weather === 'dust',
      spray = weather === 'spray'
    const muffled = weather === 'snow' || weather === 'mist'
    fade(
      bed.filter.frequency,
      rain ? 2460 + 410 * wave : freq * (0.61 + wave * 0.74) * (muffled ? 0.693 : 1),
      now,
    )
    fade(
      bed.level.gain,
      rain ? 0.051 + wave * 0.018 : amount * (0.42 + wave * 0.83) * (muffled ? 0.73 : 1),
      now,
    )
    fade(bed.pan.pan, 0.24 * Math.cos(seconds * 0.43), now)
    fade(breeze.pan.pan, Math.sin((wind.bearing - yaw) * DEG) * 0.88, now)
    // A brighter hiss in spindrift, a lower gust with windblown grit.
    const texture = sand ? 1.39 + 0.32 * wave : spray ? 2.36 + 0.93 * wave : 1
    const frequency = (177 + 42 * wind.speed) * texture
    fade(breeze.filter.frequency, frequency, now)
    fade(breeze.level.gain, windLevel(wind.speed, frequency, weather, wave), now)
    const speed = ball.ground ? clamp(speedOf(ball) / 8.8, 0, 1) : 0
    this.recordings?.update(
      env,
      prefs,
      paused,
      aiming,
      clamp(speedOf(ball) / 8.8, 0, 1),
      ball.ground && ball.surface === 'sand',
      Math.sin((wind.bearing - yaw) * DEG),
      menu,
    )
    const [tone, loudness] = roll[ball.surface]
    fade(rollSound.level.gain, loudness * Math.sqrt(speed), now, 0.024)
    fade(rollSound.filter.frequency, tone * (0.72 + speed * 2.8), now)
    fade(rollSound.source.playbackRate, 0.21 + speed * 1.49, now)
    if (active && now >= this.next && prefs.ambient > 0)
      this.next = now + this.detail(place, this.random() * 1.68 - 0.84)
  }
  dispose() {
    this.stop.abort()
    this.recordings?.dispose()
    this.recordings = undefined
    if (this.ac) void this.ac.close().catch(() => {})
    this.ac = undefined
  }
}
