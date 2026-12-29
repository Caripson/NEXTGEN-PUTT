/** Browser-only rendering fixture. Use real Web Audio nodes without a speaker or a microphone. */
import { Soundscape } from '../src/audio/soundscape'
import {
  defaults,
  places,
  point,
  surfaces,
  type Place,
  type Surface,
  type Weather,
} from '../src/course/model'
import { atRest, type PhysicsEvent } from '../src/simulation/physics'
import { windAt } from '../src/simulation/world'
import { preferences } from '../src/storage/preferences'

const rate = 48000
type Probe = {
  place?: Place
  weather?: Weather
  bed?: boolean
  speed?: number
  surface?: Surface
  bearing?: number
  hit?: Pick<PhysicsEvent, 'kind' | 'material' | 'energy'>
  muted?: boolean
  paused?: boolean
}
function measure(signal: AudioBuffer) {
  const left = signal.getChannelData(0),
    right = signal.getChannelData(1)
  let leftEnergy = 0,
    rightEnergy = 0,
    peak = 0,
    crossings = 0,
    tail = 0
  for (let i = 0; i < left.length; i++) {
    leftEnergy += left[i] * left[i]
    rightEnergy += right[i] * right[i]
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
    if (i > 0 && left[i] * left[i - 1] < 0) crossings++
    if (i >= rate * 0.42) tail += left[i] * left[i] + right[i] * right[i]
  }
  const rms = (energy: number, n = left.length) => Math.sqrt(energy / n)
  const round = (value: number) => +value.toFixed(7)
  return {
    rms: round(rms((leftEnergy + rightEnergy) / 2)),
    peak: round(peak),
    left: round(rms(leftEnergy)),
    right: round(rms(rightEnergy)),
    tail: round(rms(tail / 2, left.length - rate * 0.42)),
    crossings,
  }
}

async function probe(spec: Probe) {
  const length = spec.bed ? 4.5 : 1
  const buffer = new OfflineAudioContext(2, rate * length, rate)
  let clock = 0,
    opened = 0
  const native = window.AudioContext
  // Schedule the same graph on an offline timeline. Only these lifecycle and
  // timing properties differ from a live context. DSP still runs in the engine.
  const scheduled = new Proxy(buffer, {
    get(target, key) {
      if (key === 'currentTime') return clock
      if (key === 'state') return 'running'
      if (key === 'close') return () => Promise.resolve()
      const v = Reflect.get(target, key)
      return typeof v === 'function' ? v.bind(target) : v
    },
  })
  Reflect.set(window, 'AudioContext', function () {
    opened++
    return scheduled
  })
  // Isolate the procedural layers. Decoded recordings have separate in-game tests.
  const sound = new Soundscape(false)
  try {
    sound.listen()
    if (opened) throw Error('Created audio before first interaction')
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new Event('click'))
    if (Number(opened) !== 1) throw Error('Expected one context')
    const env = defaults(spec.place ?? 'krabi')
    env.weather = spec.weather
    const ball = atRest(point())
    ball.surface = spec.surface ?? 'felt'
    ball.vz = -(spec.speed ?? 0)
    const prefs = {
      ...preferences(),
      effects: 1,
      ambient: spec.bed || spec.bearing !== undefined ? 1 : 0,
      muted: spec.muted ?? false,
    }
    env.wind = spec.bearing === undefined ? 0 : 10
    env.gust = 0
    env.bearing = spec.bearing ?? 0
    for (let i = 0; i < length * 20; i++) {
      clock = i / 20
      sound.update(
        env,
        { wind: windAt(env, 2026, clock * 120), seconds: clock },
        ball,
        prefs,
        !!spec.paused,
        0,
      )
      if (i === 4 && spec.hit) sound.effect({ ...point(), tick: 24, ...spec.hit }, env.place)
    }
    return measure(await buffer.startRendering())
  } finally {
    sound.dispose()
    Reflect.set(window, 'AudioContext', native)
  }
}
export async function inspectAudio() {
  const probes: Record<string, Probe> = {}
  for (const weather of ['rain', 'snow'] as const)
    probes[weather] = { place: 'krabi', weather, bed: true }
  for (const place of places) probes[place] = { place, bed: true }
  for (const surface of surfaces) probes[surface] = { surface, speed: 5 }
  const strike = { kind: 'hit', energy: 7 } as const
  Object.assign(probes, {
    still: {},
    slow: { speed: 0.6 },
    fast: { speed: 8 },
    left: { bearing: 270 },
    right: { bearing: 90 },
    putt: { hit: { kind: 'hit', energy: 0.28 } },
    drive: { hit: strike },
    echo: { place: 'wadi', hit: strike },
    soft: { hit: { kind: 'bank', energy: 0.15, material: 'wood' } },
    bank: { hit: { kind: 'bank', energy: 6, material: 'wood' } },
    brass: { hit: { kind: 'bank', energy: 6, material: 'brass' } },
    bounce: { hit: { kind: 'land', energy: 2, material: 'stone' } },
    rim: { hit: { kind: 'lip', energy: 0.6 } },
    cup: { hit: { kind: 'cup', energy: 1 } },
    water: { hit: { kind: 'splash', energy: 4 } },
    dryHit: { hit: { kind: 'out', material: 'sand', energy: 4 } },
    muted: { speed: 5, bearing: 90, hit: strike, muted: true },
    paused: { speed: 5, bearing: 90, hit: strike, paused: true },
  } satisfies Record<string, Probe>)
  const samples: Record<string, ReturnType<typeof measure>> = {}
  for (const [name, spec] of Object.entries(probes)) samples[name] = await probe(spec)
  return { rate, samples }
}
