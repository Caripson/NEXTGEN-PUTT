import { weatherFor } from '../course/weather'
import { clamp, seeded, type Conditions } from '../course/model'
import type { Preferences } from '../storage/preferences'
import type { PhysicsEvent } from '../simulation/physics'
import { scenes, scoreFor, theme, showers, type Song, type Stem, type Nature } from './suite'

type Salute = 'firework' | 'shower' | 'gallery'
type Sound = Song | Nature | 'green' | 'sand' | 'plunge' | Salute
const effectFiles = ['green', 'sand', 'plunge'] as const
interface Clip {
  controller: AbortController
  buffer?: AudioBuffer
  start?: number
  retry?: number
}
interface Source {
  key: Sound
  node: AudioBufferSourceNode
  gain: GainNode
  pan: StereoPannerNode
  until: number
}
function end(source: Source, now: number) {
  if (now >= source.until) return
  source.gain.gain.cancelScheduledValues(now)
  source.gain.gain.setTargetAtTime(0, now, 0.095)
  source.node.stop(now + 0.53)
}

/** Crossfade the first fraction into the tail, then return to the
 * first unmodified sample. This avoids reintroducing MP3 padding on
 * repeated short ambiences. No secondary live sources at the seam. */
function soften(buffer: AudioBuffer) {
  const n = Math.min(Math.round(buffer.sampleRate * 0.61), Math.floor(buffer.length / 5))
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c)
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI * 0.5
      const j = channel.length - n + i
      channel[j] = channel[j] * Math.cos(u) + channel[i] * Math.sin(u)
    }
  }
  return n / buffer.sampleRate
}

/** One transport in the user's unlocked context. Queue no events during
 * downloads. Fast course changes invalidate old requests and release their
 * buffers. Generated impacts remain audible if a local file cannot decode. */
export class Recordings {
  private clips = new Map<Sound, Clip>()
  private music: GainNode
  private cue?: Source
  private nextSong?: Song
  private wantedAt = 0
  private duckUntil = 0
  private rng = seeded(6241)
  private stems = new Map<Stem, Source>()
  private accents = new Map<Stem, number>()
  private paused = true
  private drySand = false
  private latestSand = -2
  private closed = false
  private previousTag = ''
  private cheer = false
  private reaction = 1
  get musicPlaying() {
    return !!this.cue && !this.paused
  }
  private wanted = new Set<Sound>()
  constructor(
    private ac: AudioContext,
    private fx: AudioNode,
    private atmosphere: AudioNode,
    limiter: AudioNode,
  ) {
    this.music = ac.createGain()
    this.music.gain.value = 0
    this.music.connect(limiter)
  }
  private load(key: Sound, loop = false) {
    const existing = this.clips.get(key)
    if (existing && (existing.retry === undefined || this.ac.currentTime < existing.retry))
      return existing
    const clip: Clip = { controller: new AbortController() }
    this.clips.set(key, clip)
    const file = key + (key === 'green' ? '.wav' : '.mp3')
    fetch(import.meta.env.BASE_URL + 'sound/' + file, {
      signal: clip.controller.signal,
      credentials: 'omit',
    })
      .then((response) => {
        if (!response.ok) throw Error('Missing local recording')
        return response.arrayBuffer()
      })
      .then((bytes) => this.ac.decodeAudioData(bytes))
      .then((buffer) => {
        if (this.closed || clip.controller.signal.aborted) return
        if (loop) clip.start = soften(buffer)
        clip.buffer = buffer
      })
      .catch(() => {
        clip.retry = this.ac.currentTime + 30
      })
    return clip
  }
  /** Warm only the chosen menu track, with no scheduled sound under the film. */
  prime(p: Preferences) {
    if (!this.closed && p.music > 0 && !p.muted)
      this.load(p.soundtrack === 'auto' ? theme : p.soundtrack)
  }
  private start(
    key: Sound,
    clip: Clip,
    bus: AudioNode,
    level: number,
    pan: number,
    rate: number,
    offset = 0,
    duration?: number,
    cutoff = 19000,
    loop = false,
  ): Source {
    const ac = this.ac,
      now = ac.currentTime
    const gain = ac.createGain(),
      p = ac.createStereoPanner(),
      node = ac.createBufferSource()
    p.pan.value = clamp(pan, -1, 1)
    gain.gain.value = level
    node.buffer = clip.buffer!
    node.playbackRate.value = rate
    node.loop = loop
    node.loopStart = clip.start ?? 0
    if (cutoff < 18000) {
      const filter = ac.createBiquadFilter()
      filter.Q.value = -0.8
      filter.frequency.value = cutoff
      node.connect(filter).connect(gain)
      node.onended = () => {
        node.disconnect()
        filter.disconnect()
        p.disconnect()
        gain.disconnect()
      }
    } else {
      node.connect(gain)
      node.onended = () => {
        node.disconnect()
        p.disconnect()
        gain.disconnect()
      }
    }
    gain.connect(p).connect(bus)
    if (duration === undefined) node.start(now, offset)
    else node.start(now, offset, duration)
    return {
      key,
      node,
      gain,
      pan: p,
      until: loop ? Infinity : now + (duration ?? node.buffer!.duration - offset) / rate,
    }
  }
  private play(
    key: 'green' | 'sand' | 'plunge',
    level: number,
    pan: number,
    rate: number,
    offset = 0,
    length?: number,
  ) {
    const clip = this.clips.get(key)
    if (!this.paused && clip?.buffer) this.start(key, clip, this.fx, level, pan, rate, offset, length)
  }
  /** The amplitude envelope and stereo field are in the stereo master.
   * Pitch separates three shells while keeping the attack on the flash. */
  salute(key: Salute, bus: AudioNode, pan: number) {
    if (this.closed || this.paused || (key === 'gallery' && !this.cheer)) return false
    const clip = this.clips.get(key)
    if (!clip?.buffer) return false
    const rate =
      key === 'gallery'
        ? this.reaction
        : key === 'shower'
          ? 1
          : pan < 0
            ? 1.235
            : pan > 0
              ? 1.072
              : 0.845
    const level = key === 'gallery' ? 0.244 : key === 'shower' ? 0.59 : pan === 0 ? 0.81 : 0.59
    this.start(key, clip, bus, level, pan, rate, 0)
    return true
  }
  effect(e: PhysicsEvent, amount: number, pan: number) {
    const now = this.ac.currentTime
    if (e.kind === 'hit') {
      this.duckUntil = now + 1.25
      const attack = amount < 0.57 ? 1 : amount < 0.85 ? 2 : 0
      this.play('green', 0.58 + 0.74 * amount, pan, 0.83 + 0.27 * amount, attack * 0.16, 0.16)
    } else if (e.kind === 'cup') {
      this.duckUntil = now + 0.9
      this.reaction = 0.966 + 0.013 * (Math.abs(e.tick) % 6)
      const impact = Math.abs(e.tick) % 3
      this.play('green', 0.73, pan, 0.84 + 0.11 * amount, 0.48 + impact * 0.56, 0.56)
    } else if (e.kind === 'splash') {
      this.play('plunge', 0.6 + 0.3 * amount, pan, 0.9 + 0.14 * amount)
    } else if ((e.kind === 'land' || e.kind === 'out') && e.material === 'sand') this.sand(amount, pan)
  }
  private sand(amount: number, pan: number) {
    const now = this.ac.currentTime
    if (now - this.latestSand < 0.6) return
    this.latestSand = now
    this.play('sand', 0.18 + 0.16 * amount, pan, 1.3 + 0.33 * amount)
  }
  private environment(stem: Stem, now: number, wind: number) {
    const loop = stem.gap === undefined
    const sample = this.load(stem.file, loop)
    if (!sample.buffer) return
    if (loop && sample.start === undefined) sample.start = soften(sample.buffer)
    const active = this.stems.get(stem)
    if (active && now < active.until) {
      if (loop) active.pan.pan.setTargetAtTime(0.32 * wind + 0.11 * Math.sin(now * 0.42), now, 0.28)
      return
    }
    if (!loop && now < (this.accents.get(stem) ?? 0)) return
    const pan = loop ? 0.26 * wind : this.rng() * 1.42 - 0.71
    const rate = loop ? stem.rate : stem.rate * (0.932 + 0.135 * this.rng())
    const source = this.start(
      stem.file,
      sample,
      this.atmosphere,
      0,
      pan,
      rate,
      0,
      undefined,
      stem.cutoff,
      loop,
    )
    source.gain.gain.setTargetAtTime(stem.gain, now, loop ? 0.45 : 0.035)
    if (stem.gap !== undefined) {
      source.gain.gain.setTargetAtTime(0, Math.max(now + 0.1, source.until - 0.26), 0.072)
      this.accents.set(stem, source.until + stem.gap * (0.78 + 0.51 * this.rng()))
    }
    this.stems.set(stem, source)
  }
  update(
    c: Conditions,
    p: Preferences,
    paused: boolean,
    aiming: boolean,
    speed: number,
    onSand: boolean,
    wind: number,
    menu = false,
  ) {
    if (this.closed) return
    this.paused = paused || p.muted
    const now = this.ac.currentTime
    const song = p.soundtrack === 'auto' ? scoreFor(c, menu) : p.soundtrack
    const weather = weatherFor(c)
    const salute = !!p.effects && !menu && p.shotEffects && !p.reduced
    this.cheer = salute && p.cheer
    const tag = [
      c.place,
      weather,
      p.ambient > 0,
      p.effects > 0,
      p.music > 0,
      song,
      salute,
      this.cheer,
    ].join('/')
    // Keep silent channels warm during hand-off, replay and short pauses.
    if (!this.paused && tag !== this.previousTag) {
      this.previousTag = tag
      this.wanted.clear()
      if (p.effects) for (const key of effectFiles) this.wanted.add(key)
      if (salute) {
        this.wanted.add('firework')
        this.wanted.add('shower')
      }
      if (this.cheer) this.wanted.add('gallery')
      const voices = p.ambient ? scenes[c.place] : []
      if (p.ambient && weather === 'rain') this.wanted.add(showers.file)
      for (const voice of voices) this.wanted.add(voice.file)
      for (const [stem, source] of this.stems)
        if (!voices.includes(stem) && !(stem === showers && this.wanted.has(stem.file))) {
          end(source, now)
          this.stems.delete(stem)
          this.accents.delete(stem)
        }
      this.nextSong = p.music ? song : undefined
      if (this.nextSong) this.wanted.add(this.nextSong)
      if (this.cue && this.cue.key !== this.nextSong) {
        end(this.cue, now)
        this.cue = undefined
      }
      this.wantedAt = now + (p.soundtrack === 'auto' ? 0.37 : 0)
      for (const [key, clip] of this.clips) {
        if (!this.wanted.has(key)) {
          clip.controller.abort()
          this.clips.delete(key)
        }
      }
    }
    const focus = aiming || speed > 0.001 || now < this.duckUntil
    this.music.gain.setTargetAtTime(
      this.paused ? 0 : p.music * (focus ? 0.85 : 1),
      now,
      this.paused || !p.music ? 0.036 : focus ? 0.068 : 0.53,
    )
    if (this.paused) return
    if (p.effects) for (const key of effectFiles) this.load(key)
    if (salute) {
      this.load('firework')
      this.load('shower')
    }
    if (this.cheer) this.load('gallery')
    if (onSand && !this.drySand && speed > 0.055) this.sand(speed, 0)
    this.drySand = onSand
    if (p.ambient) {
      for (const stem of scenes[c.place]) this.environment(stem, now, wind)
      if (weather === 'rain') this.environment(showers, now, wind)
    }
    if (this.nextSong && now >= this.wantedAt && !this.cue) {
      const audio = this.load(this.nextSong)
      if (audio.buffer) {
        this.cue = this.start(this.nextSong, audio, this.music, 0, 0, 1, 0, undefined, 19000, true)
        this.cue.gain.gain.setTargetAtTime(1, now, 0.44)
      }
    }
  }
  quiet() {
    this.music.gain.setTargetAtTime(0, this.ac.currentTime, 0.044)
  }
  dispose() {
    this.closed = true
    for (const clip of this.clips.values()) clip.controller.abort()
    this.clips.clear()
    this.stems.clear()
    this.accents.clear()
    this.music.disconnect()
  }
}
