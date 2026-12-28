import * as T from 'three'
import { offset, type Point } from '../../course/model'
import { tint, place } from '../art'
import { foliage } from '../relief'
import type { Model } from './kit'
import type { SceneTime } from '../types'

/** One free-falling sheet batch and one spray batch for the whole course.
 * A ribbon's second parameter is flight time rather than height. The
 * texture and droplets therefore speed up as the sheets stretch. */
export class Cascades {
  private positions: number[] = []
  private flow: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private mist: number[] = []
  private spray: number[] = []
  private clock = { value: 0 }
  private reduced = { value: 0 }
  private fine = 0
  update(time: SceneTime) {
    this.clock.value = time.reduced ? 0 : time.seconds
    this.reduced.value = time.reduced ? 1 : 0
  }
  add(m: Model) {
    const { at, h, p, rnd, green, solid, stone } = m
    const detail = m.detail && this.fine++ < 8
    // Recess the water source into an actual ledge. Plant on that ledge
    // and at the edges of the ravine, leaving a continuous mouth for water.
    solid(stone, 'block', 0, 0.392, 0.136, 0.876, 0.941, 0.486, '#4e585a')
    solid(stone, 'block', 0, 0.786, 0.087, 0.804, 0.233, 0.416, '#696b69')
    solid(stone, 'clod', 0, 0.865, 0.108, 0.679, 0.217, 0.254, '#5e6759')
    solid(stone, 'block', 0, 0.823, -0.096, 0.647, 0.166, 0.268, '#606862')
    for (const s of [-1, 1]) {
      for (let j = 0; j < (detail ? 11 : 5); j++) {
        const d = j / (detail ? 10 : 4)
        const q = at(s * (0.339 + 0.084 * rnd()), d * 0.893, 0.067 - rnd() * 0.174 - 0.084 * (1 - d))
        const size = 0.256 + 0.151 * rnd()
        stone.put(
          'clod',
          q,
          size * h,
          h * (0.329 + rnd() * 0.163),
          h * (0.392 + rnd() * 0.098),
          tint('#60716b', 0.688 + 0.335 * rnd()),
          j,
        )
        if (detail || j % 2 === 0) {
          const root = place(q, 0, 0.137 * h)
          foliage(green, root, h * (0.06 + rnd() * 0.117), rnd, '#488043', detail ? 8 : 4)
          if (detail) m.broadleaf.tuft(root, h * (0.12 + 0.071 * rnd()), 3, 0xace49a)
        }
      }
    }
    const duration = Math.sqrt((2 * 0.939 * h) / 9.81)
    const strips = detail ? 22 : 9,
      rows = detail ? 16 : 6
    const sheet = (x: number, flight: number, y: number, b: number, k: number) => {
      const ripples = 0.011 * Math.cos(x * 56 + y * 8) + 0.004 * Math.sin(195 * x - y * 3)
      return at(
        x * (1 + 0.056 * y) + 0.024 * y * Math.sin(x * 34 + k),
        0.933 - 0.958 * flight * flight + b,
        -0.023 - 0.441 * flight - ripples - y * k * 0.011,
      )
    }
    const vertex = (
      point: Point,
      u: number,
      t: number,
      level: number,
      depth: number,
      scale: number,
    ) => {
      this.positions.push(point.x, point.y, point.z)
      this.flow.push(u, t, level, depth)
      const c = tint(p.color ?? '#87cadb', scale)
      this.colors.push(c.r, c.g, c.b)
    }
    for (let i = 0; i < strips; i++) {
      const first = this.positions.length / 3
      const x = (i / strips - 0.5) * 0.505
      const width = (0.505 / strips) * (i % 4 ? 0.817 + 1.068 * rnd() : 2.762)
      const drift = 0.917 + 0.174 * rnd()
      const line = i % 4 ? 0.48 + 0.52 * rnd() : 0.23
      const k = rnd()
      const shade = 0.641 + 0.35 * rnd()
      for (let j = 0; j <= rows; j++) {
        const u = j / rows
        const dx = (0.024 * Math.sin(8 * u + 8 * k) - 0.005) * u
        for (const s of [0, 1]) {
          const a = x + s * width * (1 - 0.07 * u) + dx
          const t = sheet(a, u, u, 0.016 * (k - 0.5), k + 2 * (drift - 1))
          vertex(t, (a + 0.5) * h, u * duration * drift, u, line, shade * (0.707 + 0.501 * u))
        }
        if (j < rows) {
          const a = first + j * 2
          this.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
    }
    // Expanding thin foam crescents tilted above the landing pool.
    const bottom = (u: number, v: number) =>
      at(0.319 * u, 0.011 + 0.017 * (1 - v * v), -0.451 - v * 0.122 * Math.sqrt(1 - u * u))
    const across = detail ? 22 : 9
    for (let i = 0; i < across; i++) {
      const first = this.positions.length / 3
      for (const row of [-1, 0, 1])
        for (let j = 0; j <= 1; j++) {
          const u = ((i + j) / across) * 2 - 1
          vertex(bottom(u, row), u * h * 0.319, (row + 1) * 0.201, 1.036, -row * row - 0.5, 0.97)
        }
      for (const a of [first, first + 2]) this.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const n = detail ? 260 : 38
    for (let i = 0; i < n; i++) {
      const q = at((rnd() - 0.5) * 0.493, 0.012, -0.432 - rnd() * 0.072)
      const dest = offset(
        q,
        360 * rnd(),
        (0.032 + 0.157 * rnd()) * h,
        0,
        h * (0.014 + 0.222 * rnd() ** 2),
      )
      const size = i % 5 ? 1 : 0
      this.mist.push(q.x, q.y, q.z)
      this.spray.push(dest.x - q.x, dest.y - q.y, dest.z - q.z, rnd(), h * (size ? 0.024 : 0.183), size)
    }
  }
  build() {
    const group = new T.Group()
    if (!this.indices.length) return group
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('flow', new T.Float32BufferAttribute(this.flow, 4))
    geo.computeVertexNormals()
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      opacity: 0.903,
    })
    mat.forceSinglePass = true
    mat.userData.finish = 'cascade'
    const mesh = new T.Mesh(geo, mat)
    mesh.receiveShadow = true
    mesh.renderOrder = 2
    group.add(mesh)

    const particles = new T.BufferGeometry()
    particles.setAttribute('position', new T.Float32BufferAttribute(this.mist, 3))
    const packet = new T.InterleavedBuffer(new Float32Array(this.spray), 6)
    particles.setAttribute('impulse', new T.InterleavedBufferAttribute(packet, 3, 0))
    particles.setAttribute('droplet', new T.InterleavedBufferAttribute(packet, 3, 3))
    const glint = new T.PointsMaterial({
      color: '#e4ffff',
      size: 1,
      transparent: true,
      depthWrite: false,
    })
    glint.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = this.clock
      shader.uniforms.still = this.reduced
      const vars = 'varying float strength;\n'
      shader.vertexShader =
        vars +
        'attribute vec3 impulse,droplet;uniform float seconds,still;\n' +
        shader.vertexShader
          .replace(
            '#include <begin_vertex>',
            `
          float t=fract(seconds*sqrt(9.81/(8.*max(.036,impulse.y)))+droplet.x);
          vec3 transformed=position+impulse*vec3(t,4.*t*(1.-t),t);
          strength=sin(3.14159265*t)*mix(.13,.81,droplet.z)*(1.-.72*still);
        `,
          )
          .replace('gl_PointSize = size;', 'gl_PointSize = size*droplet.y;')
      shader.fragmentShader =
        vars +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float d=distance(gl_PointCoord,vec2(.5));
          diffuseColor.a*=strength*(1.-smoothstep(.0,.5,d));
          #include <opaque_fragment>
        `,
        )
    }
    const spray = new T.Points(particles, glint)
    spray.frustumCulled = false
    spray.renderOrder = 3
    group.add(spray)
    return group
  }
}
