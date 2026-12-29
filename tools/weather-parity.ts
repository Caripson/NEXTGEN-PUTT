/** Compare the actual vertex and compute shaders at the same clock tick.
 * No 3D game, network resources or physical GPUs. This is intentionally a
 * separate check from the single-API hardware probe in device.ts. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { capacity, particleSeeds, stride } from '../src/render/particles/runtime'
import { weatherVertex } from '../src/render/particles/shading'
import type { connect } from '../src/render/particles/weather-gpu'
import { loadProbe } from './weather-probe'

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
    async ({ glsl, seeds, count, stride }) => {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2')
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
      gl.uniform1f(gl.getUniformLocation(program, 'lag'), -1)
      const module = Reflect.get(window, 'Weather') as { connect: typeof connect }
      let lost = false
      const stream = await module.connect(false, () => {
        lost = true
      })
      if (typeof stream === 'string') throw Error('No software device')
      const measurements = []
      const times = [0, 2.4, 8, 19.5, 31.25]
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
            gl.beginTransformFeedback(gl.POINTS)
            gl.drawArrays(gl.POINTS, 0, count)
            gl.endTransformFeedback()
            gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, actual)
            const expected = await new Promise<Float32Array>((resolve, reject) => {
              const timer = window.setTimeout(() => reject(Error('Readback timed out')), 10000)
              if (
                !stream.send({ seconds, mode, count, meanX, meanZ, windX, windZ }, (data) => {
                  clearTimeout(timer)
                  resolve(data.slice())
                })
              )
                reject(Error('Missed batch'))
            })
            if (
              lost ||
              gl.getError() !== gl.NO_ERROR ||
              gl.isContextLost() ||
              !actual.every(Number.isFinite) ||
              expected.length !== count * stride ||
              !expected.every(Number.isFinite)
            )
              throw Error('Invalid buffers')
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
      } finally {
        stream.destroy()
        gl.deleteBuffer(input)
        gl.deleteBuffer(out)
        gl.deleteProgram(program)
      }
      return { particles: count, times, measurements }
    },
    { glsl, count: capacity, seeds: Array.from(particleSeeds(capacity)), stride },
  )
  assert.deepEqual(issues, [])
  const summary = {
    browser: 'Chromium ' + browser.version(),
    mode: 'SwiftShader WebGL 2 and WebGPU at matching field times',
    ...report,
  }
  console.log(summary)
  for (const v of report.measurements) {
    assert.ok(v.maxMetres < 0.001, v.name + ' position')
    assert.ok(v.maxMetresPerSecond < 0.001, v.name + ' velocity')
    assert.ok(v.maxBrightness < 0.001, v.name + ' radiance')
  }
  await mkdir(output, { recursive: true })
  await writeFile(join(output, 'results.json'), JSON.stringify(summary, null, 2) + '\n')
} finally {
  await browser.close()
}
