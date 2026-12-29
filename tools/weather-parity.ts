/** Compare the vertex and compute paths at the same tick, then compare
 * delayed GPU readbacks with a fresh view of the same wind field.
 * No 3D game, network resources or physical GPUs. This is intentionally a
 * separate check from the single-API hardware probe in device.ts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { readCourse } from '../src/course/format'
import { DEG } from '../src/course/model'
import { HZ, windAt } from '../src/simulation/world'
import { capacity, particleSeeds, stride, type AirFrame } from '../src/render/particles/runtime'
import { weatherVertex } from '../src/render/particles/shading'
import type { connect } from '../src/render/particles/weather-gpu'
import { loadProbe } from './weather-probe'

// The asynchronous view often projects a result computed one to three
// display frames earlier. Replay the real gusts in every weather family.
const times = [0, 2.4, 8, 19.5, 31.25]
const windSeed = 1914
const moments = [
  ['neon-cascade', 1],
  ['aurora-pass', 2],
  ['wadi', 5],
  ['krabi', 6],
] as const
const fields = moments.map(([course, mode]) => {
  const { conditions: env } = readCourse(readFileSync(`public/holes/${course}.ngputt.json`, 'utf8'))
    .holes[0]
  return {
    course,
    mode,
    meanX: Math.sin(env.bearing * DEG) * env.wind,
    meanZ: -Math.cos(env.bearing * DEG) * env.wind,
    frames: times.map((seconds) => {
      const tick = Math.round(seconds * HZ)
      const { x: windX, z: windZ } = windAt(env, windSeed, tick)
      return {
        seconds,
        windX,
        windZ,
        views: [2, 6, 12, 16].map((ticks) => {
          const { x, z } = windAt(env, windSeed, tick + ticks)
          return { ticks, lag: ticks / HZ, x, z }
        }),
      }
    }),
  }
})

// Transform feedback reads world position, brightness and velocity just
// before camera wrapping and roof occlusion. All later shading is shared.
const vertex = weatherVertex(false)
const cut = vertex.indexOf('vec3 p;\n      p.xz=mod(')
assert.ok(cut > 0, 'Missing weather shader projection boundary')
const glsl = `#version 300 es
precision highp float;
#define attribute in
#define varying out
#define texture2D texture
uniform vec3 cameraPosition;
out vec4 displacement;
out vec3 speedAtTick;
${vertex.slice(0, cut)}
displacement=vec4(anchor.x,height,anchor.y,intensity);
speedAtTick=vel;
gl_Position=vec4(0.,0.,0.,1.);
}`
const output = process.env.OUTPUT ?? '.artifacts/weather-parity'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--use-webgpu-adapter=swiftshader',
    '--enable-unsafe-webgpu',
  ],
})
try {
  const { page, issues } = await loadProbe(browser)
  const report = await page.evaluate(
    async ({ glsl, seeds, count, stride, times, fields }) => {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2')!
      if (!gl) throw Error('WebGL 2 unavailable')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      if (!ext || !/swiftshader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)))
        throw Error('Requires WebGL on SwiftShader')
      const adapter = await navigator.gpu?.requestAdapter()
      if (!adapter || adapter.info?.architecture !== 'swiftshader')
        throw Error('Requires WebGPU on SwiftShader')
      const program = gl.createProgram()
      for (const [type, code] of [
        [gl.VERTEX_SHADER, glsl],
        [
          gl.FRAGMENT_SHADER,
          '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}',
        ],
      ] as const) {
        const shader = gl.createShader(type)
        if (!shader) throw Error('Missing shader')
        gl.shaderSource(shader, code)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(shader) ?? 'Compile failure')
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
      }
      gl.transformFeedbackVaryings(program, ['displacement', 'speedAtTick'], gl.INTERLEAVED_ATTRIBS)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) ?? 'Link failure')
      gl.useProgram(program)
      gl.enable(gl.RASTERIZER_DISCARD)
      const attr = gl.getAttribLocation(program, 'seed')
      const input = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, input)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seeds), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(attr)
      gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0)
      const out = gl.createBuffer()
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out)
      const actual = new Float32Array(count * 7)
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, actual.byteLength, gl.STREAM_READ)
      gl.uniform1i(gl.getUniformLocation(program, 'eddies'), 1)
      const module = Reflect.get(window, 'Weather') as { connect: typeof connect }
      let lost = false
      const stream = await module.connect(false, () => {
        lost = true
      })
      if (typeof stream === 'string') throw Error('No software device')
      const gpu = stream
      const probe = {
        async batch(frame: AirFrame) {
          const values = await new Promise<Float32Array>((resolve, reject) => {
            const timer = window.setTimeout(() => reject(Error('Readback timed out')), 10000)
            if (
              !gpu.send(frame, (data) => {
                clearTimeout(timer)
                resolve(data.slice())
              })
            ) {
              clearTimeout(timer)
              reject(Error('Missed batch'))
            }
          })
          if (lost || values.length !== count * stride || !values.every(Number.isFinite))
            throw Error('Invalid compute buffer')
          return values
        },
        project(lag: number, target: Float32Array<ArrayBuffer>) {
          gl.uniform1f(gl.getUniformLocation(program, 'lag'), lag)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS, 0, count)
          gl.endTransformFeedback()
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, target)
          if (gl.getError() !== gl.NO_ERROR || gl.isContextLost() || !target.every(Number.isFinite))
            throw Error('Invalid display buffer')
        },
      }
      const measurements = []
      const delays = []
      try {
        for (const [name, mode] of [
          ['rain', 1],
          ['snow', 2],
          ['dust', 5],
          ['spray', 6],
        ] as const) {
          gl.uniform1f(gl.getUniformLocation(program, 'effect'), mode)
          let position = 0,
            velocity = 0,
            radiance = 0
          for (const seconds of times) {
            const meanX = 1.6,
              meanZ = 5.7,
              windX = 3.3 * Math.sin(seconds),
              windZ = 5.5 * Math.cos(seconds)
            gl.uniform2f(gl.getUniformLocation(program, 'mean'), meanX, meanZ)
            gl.uniform2f(gl.getUniformLocation(program, 'gust'), windX, windZ)
            gl.uniform1f(gl.getUniformLocation(program, 'seconds'), seconds)
            probe.project(-1, actual)
            const expected = await probe.batch({ seconds, mode, count, meanX, meanZ, windX, windZ })
            for (let i = 0; i < count; i++) {
              const a = i * 7,
                b = i * stride
              position = Math.max(
                position,
                Math.hypot(
                  actual[a] - expected[b],
                  actual[a + 1] - expected[b + 1],
                  actual[a + 2] - expected[b + 2],
                ),
              )
              radiance = Math.max(radiance, Math.abs(actual[a + 3] - expected[b + 3]))
              velocity = Math.max(
                velocity,
                Math.hypot(
                  actual[a + 4] - expected[b + 4],
                  actual[a + 5] - expected[b + 5],
                  actual[a + 6] - expected[b + 6],
                ),
              )
            }
          }
          measurements.push({
            name,
            maxMetres: position,
            maxMetresPerSecond: velocity,
            maxBrightness: radiance,
          })
        }
        // Feed the computed flying particles back to the real vertex shader,
        // first with live wind and no lag, then by advancing the older batch.
        const motion = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, motion)
        for (const [name, offset] of [
          ['flight', 0],
          ['velocity', 16],
        ] as const) {
          const location = gl.getAttribLocation(program, name)
          gl.enableVertexAttribArray(location)
          gl.vertexAttribPointer(location, 4, gl.FLOAT, false, stride * 4, offset)
        }
        const direct = new Float32Array(actual.length)
        for (const { course, mode, meanX, meanZ, frames } of fields) {
          gl.uniform1f(gl.getUniformLocation(program, 'effect'), mode)
          gl.uniform2f(gl.getUniformLocation(program, 'mean'), meanX, meanZ)
          const errors = new Map<number, { values: number[]; missed: number; extra: number }>()
          for (const { seconds, windX, windZ, views } of frames) {
            const computed = await probe.batch({ seconds, mode, count, meanX, meanZ, windX, windZ })
            gl.bufferData(gl.ARRAY_BUFFER, computed, gl.DYNAMIC_DRAW)
            gl.uniform2f(gl.getUniformLocation(program, 'sampleGust'), windX, windZ)
            for (const { ticks, lag, x, z } of views) {
              gl.uniform2f(gl.getUniformLocation(program, 'gust'), x, z)
              gl.uniform1f(gl.getUniformLocation(program, 'seconds'), seconds + lag)
              probe.project(-1, direct)
              probe.project(lag, actual)
              const sample = errors.get(ticks) ?? { values: [], missed: 0, extra: 0 }
              for (let i = 0; i < actual.length; i += 7) {
                // A pre-launch point may still be metres below the sea.
                // Count a delayed birth independently of visible drift.
                if (mode === 6 && (direct[i + 1] <= 0 || actual[i + 1] <= 0)) {
                  if (direct[i + 1] > 0) sample.missed++
                  if (actual[i + 1] > 0) sample.extra++
                  continue
                }
                sample.values.push(
                  Math.hypot(
                    direct[i] - actual[i],
                    direct[i + 1] - actual[i + 1],
                    direct[i + 2] - actual[i + 2],
                  ),
                )
              }
              errors.set(ticks, sample)
            }
          }
          for (const [ticks, { values, missed, extra }] of errors) {
            values.sort((a, b) => a - b)
            delays.push({
              course,
              ticks,
              samples: values.length,
              missed,
              extra,
              median: values[Math.floor(values.length * 0.5)],
              p95: values[Math.ceil(values.length * 0.95) - 1],
              max: values[values.length - 1],
              overOneCm: values.filter((e) => e > 0.01).length,
            })
          }
        }
        gl.deleteBuffer(motion)
      } finally {
        stream.destroy()
        gl.deleteBuffer(input)
        gl.deleteBuffer(out)
        gl.deleteProgram(program)
      }
      return { particles: count, times, measurements, delays }
    },
    { glsl, times, fields, count: capacity, seeds: Array.from(particleSeeds(capacity)), stride },
  )
  assert.deepEqual(issues, [])
  const summary = {
    browser: 'Chromium ' + browser.version(),
    mode: 'SwiftShader WebGL 2 and WebGPU with matched and delayed particle samples',
    windSeed,
    hz: HZ,
    ...report,
  }
  console.log(summary)
  for (const v of report.measurements) {
    assert.ok(v.maxMetres < 0.001, v.name + ' position')
    assert.ok(v.maxMetresPerSecond < 0.001, v.name + ' velocity')
    assert.ok(v.maxBrightness < 0.001, v.name + ' radiance')
  }
  assert.equal(report.delays.length, 16)
  for (const record of report.delays) {
    const detail = record.course + ' at ' + record.ticks + ' ticks'
    assert.ok(record.samples > 4000, detail)
    assert.equal(record.missed + record.extra, 0, detail + ' spray births')
    assert.ok(record.max < (record.ticks <= 6 ? 0.001 : 0.005), detail + ' position')
  }
  await mkdir(output, { recursive: true })
  await writeFile(join(output, 'results.json'), JSON.stringify(summary, null, 2) + '\n')
} finally {
  await browser.close()
}
