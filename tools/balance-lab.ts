/** Inspect the actual four buses with decoded samples on Web Audio's offline
 * clock. The lab never connects to the computer's speakers or input device. */
import { Soundscape } from '../src/audio/soundscape'
import { point, type Conditions } from '../src/course/model'
import { atRest } from '../src/simulation/physics'
import { windAt } from '../src/simulation/world'
import { preferences } from '../src/storage/preferences'

const rate = 44100
export async function inspect(env: Conditions, listen: boolean, cheer: boolean) {
  const ac = new OfflineAudioContext(8, rate * 12, rate)
  let clock = 0
  const sound = new Soundscape()
  const final = ac.createChannelMerger(8)
  const graph = new Proxy(ac, {
    get(target, k) {
      if (k === 'currentTime') return clock
      if (k === 'state') return 'running'
      if (k === 'close') return () => Promise.resolve()
      if (k === 'destination') return monitor
      const val = Reflect.get(target, k)
      return typeof val === 'function' ? val.bind(target) : val
    },
  })
  const monitor = ac.createGain()
  function tap(source: AudioNode, index: number) {
    const pair = ac.createChannelSplitter(2)
    source.connect(pair)
    pair.connect(final, 0, 2 * index)
    pair.connect(final, 1, 2 * index + 1)
  }
  final.connect(ac.destination)
  const prefs = { ...preferences(), cheer }
  const b = atRest(point())
  try {
    sound.listen(graph as unknown as AudioContext)
    const mixer = Reflect.get(sound, 'recordings')
    const salute = Reflect.get(mixer, 'salute') as (...args: unknown[]) => boolean
    const voices: string[] = []
    Reflect.set(mixer, 'salute', (...args: unknown[]) => {
      const started = salute.apply(mixer, args)
      if (started) voices.push(String(args[0]))
      return started
    })
    tap(Reflect.get(mixer, 'music'), 0)
    tap(Reflect.get(sound, 'ambient'), 1)
    tap(Reflect.get(sound, 'effects'), 2)
    tap(monitor, 3)
    const clips = Reflect.get(mixer, 'clips') as Map<string, { buffer?: AudioBuffer; retry?: number }>
    const update = () => {
      b.vz = clock > 5 && clock < 7.5 ? -5 : 0
      const wind = windAt(env, 2026, clock * 120)
      sound.update(env, { wind, seconds: clock }, b, prefs, false, 0, clock >= 4 && clock < 5)
    }
    for (const time of [0, 0.45]) {
      clock = time
      update()
      const deadline = performance.now() + 45000
      while ([...clips.values()].some((c) => !c.buffer)) {
        if (performance.now() > deadline || [...clips.values()].some((c) => c.retry))
          throw Error(
            'Missing local audio ' +
              [...clips]
                .filter(([, v]) => !v.buffer)
                .map(([k]) => k)
                .join(','),
          )
        await new Promise((resolve) => setTimeout(resolve, 16))
      }
    }
    for (let i = 10; i < 240; i++) {
      clock = i / 20
      update()
      if (i === 100) sound.effect({ ...point(), kind: 'hit', energy: 5, tick: 600 }, env.place)
      if (i === 150) sound.effect({ ...point(), kind: 'cup', energy: 1, tick: 900 }, env.place)
      if (i > 150 && i <= 202) sound.salute((i - 151) / 20, (i - 150) / 20)
    }
    const rendered = await ac.startRendering()
    const db = (v: number) => +(20 * Math.log10(Math.max(1e-8, v))).toFixed(2)
    const span = (bus: number, start: number, end: number) => {
      let peak = 0,
        energy = 0
      for (let j = 2 * bus; j <= 2 * bus + 1; j++) {
        const channel = rendered.getChannelData(j)
        for (let i = rate * start; i < rate * end; i++) {
          const v = channel[i]
          energy += v * v
          peak = Math.max(peak, Math.abs(v))
        }
      }
      return { rms: db(Math.sqrt(energy / (2 * rate * (end - start)))), peak: db(peak) }
    }
    const balance = (start: number, end: number) => {
      const music = span(0, start, end).rms,
        ambient = span(1, start, end).rms
      return { music, ambient, lead: +(music - ambient).toFixed(2) }
    }
    let pcm = ''
    if (listen) {
      const buffer = new Int16Array(2 * rendered.length)
      for (let j = 0; j < 2; j++) {
        const channel = rendered.getChannelData(6 + j)
        for (let i = 0; i < channel.length; i++)
          buffer[2 * i + j] = Math.round(32767 * Math.min(1, Math.max(-1, channel[i])))
      }
      const bytes = new Uint8Array(buffer.buffer)
      for (let i = 0; i < bytes.length; i += 0x4000)
        pcm += String.fromCharCode(...bytes.subarray(i, i + 0x4000))
      pcm = btoa(pcm)
    }
    return {
      place: env.place,
      wind: env.wind,
      files: [...clips.keys()],
      voices,
      idle: balance(1.5, 4),
      focus: balance(4.5, 7.5),
      finish: span(2, 7.5, 10.5),
      mix: span(3, 0, 12),
      pcm,
    }
  } finally {
    sound.dispose()
  }
}
