import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'
import { build } from 'vite'
import { places, surfaces } from '../src/course/model'
import type * as Lab from './sound-lab'

const bundles = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: { write: false, lib: { entry: 'tools/sound-lab.ts', name: 'PuttAudio', formats: ['iife'] } },
})
const code = Array.isArray(bundles) ? bundles[0] : bundles
if (!('output' in code) || code.output[0].type !== 'chunk')
  throw Error('Audio fixture compilation failed')
const { ENGINE, CHROMIUM_BIN, OUTPUT } = process.env
const engines = ENGINE ? [ENGINE] : ['webkit', 'chromium']
for (const engine of engines) {
  assert(engine === 'webkit' || engine === 'chromium')
  const browser =
    engine === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ executablePath: CHROMIUM_BIN, args: ['--disable-gpu'] })
  try {
    const page = await browser.newPage()
    await page.addScriptTag({ content: code.output[0].code })
    const result = await page.evaluate(() =>
      (Reflect.get(globalThis, 'PuttAudio') as typeof Lab).inspectAudio(),
    )
    const { samples: s } = result
    const dir = OUTPUT ?? '.artifacts'
    mkdirSync(dir, { recursive: true })
    const file = dir + '/audio-' + engine + '.json'
    writeFileSync(
      file,
      JSON.stringify({ engine, version: browser.version(), ...result }, null, 2) + '\n',
    )
    const zero = ['paused', 'muted', 'still']
    for (const [name, v] of Object.entries(s)) {
      assert.ok(Object.values(v).every(Number.isFinite), name + ' produced a non-finite value')
      assert.ok(v.peak < 1, name + ' reached full scale')
      if (zero.includes(name)) assert.ok(v.peak < 1e-6, name + ' should be silent')
      else assert.ok(v.rms > 1e-6, name + ' should be audible')
    }
    for (const list of [places, surfaces]) {
      const signatures = list.map((name) => [s[name].rms, s[name].crossings].join('/'))
      assert.equal(new Set(signatures).size, list.length, 'Unexpected identical audio probes')
    }
    assert.ok(
      s.rain.rms > s.krabi.rms && s.snow.rms < s.krabi.rms,
      'Rain and snow should reshape the shore ambience',
    )
    assert.ok(s.left.left > s.left.right && s.right.right > s.right.left, 'Wind should change sides')
    assert.ok(s.fast.rms > s.slow.rms, 'Rolling level should increase with speed')
    assert.ok(s.drive.rms > s.putt.rms, 'Putter impulse should increase with power')
    assert.ok(s.bank.rms > s.soft.rms, 'Rebounds should respond to speed')
    assert.ok(s.dryHit.tail < s.water.tail, 'Sand has no trailing water bubbles')
    assert.notEqual(s.brass.crossings, s.bank.crossings, 'Brass and wood should differ')
    assert.ok(s.echo.tail > s.drive.tail + 1e-5, 'Canyon should have a longer tail')
    console.log(
      engine,
      browser.version(),
      Object.keys(s).length,
      'probes verified at',
      result.rate,
      'Hz',
      file,
    )
  } finally {
    await browser.close()
  }
}
