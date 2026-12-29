/** NEXTGEN PUTT · A waterfall lip, torn sheets and an impact lake.
 * A single transparent batch and one spray draw for the whole course. */
import * as T from 'three'
import { offset, type Point } from '../../course/model'
import { lip, runout, plunge } from '../../course/plunge'
import type { Course } from '../../course/geometry'
import { tint, place } from '../art'
import { foliage } from '../relief'
import type { Model } from './kit'
import type { SceneTime } from '../types'

export class Cascades {
  course?: Course
  private positions: number[] = []
  private flow: number[] = []
  private edges: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private mist: number[] = []
  private spray: number[] = []
  private clock = { value: 0 }
  private reduced = { value: 0 }
  private gust = { value: new T.Vector2() }
  private light = { value: 1 }
  private fine = 0
  update(time: SceneTime) {
    this.clock.value = time.reduced ? 0 : time.seconds
    this.reduced.value = time.reduced || time.plan ? 1 : 0
    this.gust.value.set(time.wind.x, time.wind.z).multiplyScalar(this.reduced.value ? 0 : 1)
    this.light.value = 0.58 + 0.42 * time.daylight
  }
  add(m: Model) {
    const { at, h, p, rnd, green, solid, stone } = m
    const detail = m.detail && this.fine++ < 8
    const { duration, level, drop } = plunge(p, this.course)
    const bed = (level - p.y) / h
    // Overhang above a wet undercut, an inlet and battered stone shelves.
    solid(stone, 'block', 0, 0.361 + bed * 0.5, 0.135, 0.781, 0.907 - bed, 0.43, '#394746')
    solid(stone, 'block', 0, 0.784, 0.074, 0.754, 0.245, 0.455, '#465250')
    solid(stone, 'clod', 0, 0.805, -0.047, 0.727, 0.214, 0.289, '#637066')
    for (let i = 0; i < (detail ? 17 : 8); i++) {
      const side = rnd() - 0.5
      const u = rnd() * 0.754
      const width = 0.042 + rnd() * 0.11
      stone.put(
        'clod',
        at(side * 0.69, 0.113 + u, -0.069 - 0.197 * (0.83 - u)),
        width * h,
        (0.11 + 0.28 * rnd()) * h,
        0.142 * h,
        tint('#394543', 0.61 + 0.62 * rnd()),
        rnd() * 4.6,
      )
    }
    for (const s of [-1, 1]) {
      const n = detail ? 13 : 6
      for (let j = 0; j < n; j++) {
        const d = j / (n - 1)
        const q = at(
          s * (0.339 + 0.084 * rnd()),
          bed * (1 - d) + d * 0.898,
          0.047 - rnd() * 0.18 - 0.129 * (1 - d),
        )
        stone.put(
          'clod',
          q,
          h * (0.226 + 0.149 * rnd()),
          h * (0.244 + 0.141 * rnd()),
          h * (0.27 + 0.193 * rnd()),
          tint('#60716b', 0.594 + 0.423 * rnd()),
          j,
        )
        if (detail || j % 2 === 0) {
          const root = place(q, 0, 0.102 * h)
          foliage(green, root, h * (0.045 + rnd() * 0.092), rnd, '#487341', detail ? 7 : 4)
          if (detail) m.broadleaf.tuft(root, h * (0.092 + 0.067 * rnd()), 3, 0xace49a)
        }
      }
      // Smooth wet boulders split the lower fans of white water.
      for (let j = 0; j < (detail ? 9 : 4); j++) {
        const size = (s < 0 ? 1.13 : 0.77) * (0.025 + 0.091 * rnd())
        const q = at(
          s * (0.191 + 0.204 * rnd()),
          bed - 0.006 + 0.011 * Math.cos(j),
          -0.293 - 0.294 * rnd(),
        )
        stone.put(
          'clod',
          q,
          h * size * (1.42 + 0.32 * Math.sin(j * 6.713)),
          h * size * (0.88 + 0.29 * Math.sin(2.4 * j)),
          h * size * 1.37,
          tint(j % 3 === 0 ? '#53634c' : '#44544f', 0.71 + rnd() * 0.53),
          j * 3.71,
        )
      }
    }
    const hue = tint(p.color ?? '#87cadb')
    const vertex = (
      q: Point,
      x: number,
      t: number,
      u: number,
      strength: number,
      edge: number,
      seed: number,
      drag: number,
      shade: number,
    ) => {
      this.positions.push(q.x, q.y, q.z)
      this.flow.push(x, t, u, strength)
      this.edges.push(edge, seed, drag, h)
      this.colors.push(hue.r * shade, hue.g * shade, hue.b * shade)
    }
    const join = (i: number, step = 2) =>
      this.indices.push(i, i + 1, i + step, i + 1, i + step + 1, i + step)
    // Keep distinct torrents. Thin veils behind them expose the dark cleft.
    const groups = detail ? 5 : 3
    const streams = detail ? 7 : 4
    const rows = detail ? 31 : 12
    const weights = Array.from(
      { length: groups },
      (_, i) => (i === 1 ? 1.31 : 0.68) + rnd() ** 2 * 0.82,
    )
    const total = weights.reduce((a, b) => a + b, 0)
    let side = -0.252
    const hits: Point[] = []
    for (let j = 0; j < groups; j++) {
      const span = (0.504 * weights[j]) / total
      // A fin of wet stone splits the crest. Narrow drips reunite under
      // the main fan, well below the edge, instead of joining at the lip.
      const fork = j === Math.floor(groups / 2)
      const core = side + span * (0.44 + 0.13 * rnd())
      if (fork) {
        const fin = at(core, lip - 0.051, -0.091)
        stone.put('clod', fin, h * span * 1.17, h * 0.152, h * 0.192, tint('#445247'), 0.218)
        stone.put(
          'clod',
          at(core - 0.024, lip - 0.156, -0.167),
          h * span * 1.23,
          h * 0.184,
          h * 0.134,
          tint('#324342'),
          0.752,
        )
        stone.put(
          'clod',
          at(core + 0.002, lip + 0.007, -0.103),
          h * span * 0.946,
          h * 0.038,
          h * 0.103,
          tint('#516637'),
          0.341,
        )
      }
      side += span
      const broad =
        (fork ? 0.36 : j === 0 ? 0.611 : j === groups - 1 ? 0.71 : 1.057) * (0.91 + 0.36 * rnd()) * span
      const out = 0.054 * (rnd() - 0.5)
      const reach = runout + 0.163 * (rnd() - 0.5) - (fork ? 0.084 : 0)
      const start = (fork ? 0.094 : 0.137) + out
      // Travel on the shelf first. A horizontal jet leaves the lip with
      // zero vertical velocity, so the top of the fall has a round shoulder.
      const inlet = this.positions.length / 3
      for (let n = 0; n < 4; n++) {
        const u = (n - 3) / 3
        for (const s of [-1, 1]) {
          const x = core + s * broad * (0.51 - 0.056 * u)
          vertex(
            at(x, lip + 0.007 * u, -start - 0.139 * u),
            x * h,
            duration * u * 0.421,
            u * 0.19,
            0.71,
            s,
            core,
            0,
            0.79,
          )
        }
        if (n < 3) join(inlet + 2 * n)
      }
      for (let i = 0; i < streams; i++) {
        const first = this.positions.length / 3
        const lace = i > streams - 3
        const seed = rnd()
        const centre = core + (i ? (0.5 - rnd()) * broad : 0)
        const width = broad * (i === 0 ? 1.498 : lace ? 0.038 + 0.131 * rnd() : 0.215 + 0.379 * rnd())
        const density = (fork ? 0.52 : 1) * (i === 0 ? 0.274 : lace ? 0.427 : 0.51 + 0.439 * rnd())
        const speed = i === 0 ? -0.029 : lace ? 0.104 * (rnd() - 0.43) : 0.034 * rnd()
        const height = 0.012 * (seed - 0.5) - 0.034 * Math.abs(centre)
        const lift = 0.087 * (rnd() - 0.5) - 0.106 * centre
        const shade = 0.56 + 0.343 * rnd()
        for (let n = 0; n <= rows; n++) {
          const u = n / rows,
            t = u * duration
          const stretch = u * u
          const x =
            centre + u * lift + stretch * centre * 0.211 + 0.0071 * u * Math.sin(16 * u + 32 * seed)
          const half =
            width * (0.51 + 0.055 * Math.sin(seed * 17 + u * 5) + stretch * (lace ? 0.48 : 0.25))
          const z = -start - (reach - start + speed) * u
          const y = lip + height * (1 - u) - (drop / h) * stretch
          for (const s of [-1, 1]) {
            const a = x + s * half
            const q = at(
              a,
              y - 0.008 * stretch * stretch,
              z + 0.007 * Math.sin(60 * centre + u * 5 + seed) + 0.012 * s * (seed - 0.5),
            )
            vertex(
              q,
              (a + seed * 0.081) * h,
              t,
              u,
              density,
              s,
              seed,
              lace ? 0.036 : 0.008,
              shade + 0.38 * u,
            )
          }
          if (n < rows) join(first + 2 * n)
          if (n === rows) hits.push(at(x, bed + 0.012, z))
        }
      }
    }

    // Natural spring lip. Wind-sheared roots and moss grow on exposed
    // shelves, with the wet centre and falling water left unobstructed.
    for (const s of [-1, 1]) {
      const shelves = detail ? 16 : 6
      for (let j = 0; j < shelves; j++) {
        const crest = j < 3
        const reach = crest ? 0.059 + rnd() * 0.16 : 0.243 + rnd() * 0.094
        const u = crest ? 0.917 + 0.033 * rnd() : 0.077 + 0.797 * rnd()
        const q = at(s * (crest ? 0.251 + rnd() * 0.122 : 0.28 + rnd() * 0.168), u, -reach)
        const r = 0.067 + 0.101 * rnd()
        const face = tint('#464f49', 0.846 + 0.41 * rnd())
        stone.put('clod', q, h * r * 1.17, h * r * 0.86, h * r * 1.59, face, rnd() * 5)
        const ledge = offset(q, p.yaw, -r * 0.51 * h, 0, r * 0.31 * h)
        stone.put(
          'clod',
          ledge,
          r * h,
          r * h * 0.48,
          r * h * 0.91,
          tint('#44571f', 0.721 + 0.33 * rnd()),
          rnd() * 6,
        )
        const root = offset(ledge, p.yaw, -r * 0.25 * h, 0, r * 0.186 * h)
        foliage(green, root, h * (0.041 + 0.067 * rnd()), rnd, '#628433', detail ? 8 : 4)
        if (detail) {
          m.broadleaf.tuft(root, h * (0.088 + rnd() * 0.084), 4, 0xaec969)
          if (j % 3 === 0) {
            let last = root
            const length = 0.072 + rnd() * 0.204
            for (let k = 1; k <= 7; k++) {
              const x = k / 7
              const tip = offset(
                root,
                p.yaw,
                -h * (0.023 + x * 0.02),
                h * 0.008 * Math.cos(x * 7),
                -x * h * length,
              )
              green.beam(last, tip, 0.0027 * h, '#44532a')
              m.broadleaf.tuft(tip, h * (0.026 + 0.024 * rnd()), 2, 0xaac473)
              last = tip
            }
          }
        }
      }
    }
    // One irregular pool with an aerated centre, fading rings and backwash.
    // The local current is aligned with the lip even after rotating a part.
    const nn = detail ? 27 : 13,
      mm = detail ? 14 : 7
    const first = this.positions.length / 3
    for (let j = 0; j <= mm; j++)
      for (let i = 0; i <= nn; i++) {
        const u = (i / nn) * 2 - 1,
          v = (j / mm) * 2 - 1
        const core = Math.max(0, 1 - 1.42 * u * u - 3.68 * v * v)
        const foam =
          (0.014 + 0.007 * Math.cos(u * 22 + v * 15) + 0.004 * Math.sin(31 * v - 18 * u)) * core
        const q = at(u * 0.445, bed + 0.003 + foam, -runout - 0.251 * v)
        vertex(q, u, v, 1.015, -1, 0, 0, 0, 0.81)
        if (i < nn && j < mm) join(first + i + j * (nn + 1), nn + 1)
      }
    const n = detail ? 854 : 98
    for (let i = 0; i < n; i++) {
      const q = hits[i % hits.length]
      const mist = i % 10 === 0,
        veil = !mist && i % 6 === 0
      const origin = offset(q, p.yaw, (rnd() - 0.5) * h * 0.05, (rnd() - 0.5) * h * 0.084)
      const dest = offset(
        origin,
        p.yaw + 320 * rnd() - 160,
        -(0.032 + 0.134 * rnd()) * h,
        0,
        h * (mist ? 0.142 + 0.192 * rnd() : 0.007 + 0.126 * rnd() ** 2),
      )
      const size = mist ? 0.19 + 0.317 * rnd() : veil ? 0.024 + 0.073 * rnd() : 0.0016 + 0.0052 * rnd()
      this.mist.push(origin.x, origin.y, origin.z)
      this.spray.push(
        dest.x - origin.x,
        dest.y - origin.y,
        dest.z - origin.z,
        rnd(),
        h * size,
        mist ? 2 : veil ? 1 : 0,
      )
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
    geo.setAttribute('jet', new T.Float32BufferAttribute(this.edges, 4))
    geo.computeVertexNormals()
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      opacity: 0.993,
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
      color: '#ddf6f7',
      size: 1,
      transparent: true,
      depthWrite: false,
    })
    glint.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = this.clock
      shader.uniforms.still = this.reduced
      shader.uniforms.breeze = this.gust
      shader.uniforms.day = this.light
      const vars = 'varying vec3 plume; uniform float day;\n'
      shader.vertexShader =
        vars +
        'attribute vec3 impulse,droplet;uniform float seconds,still;uniform vec2 breeze;\n' +
        shader.vertexShader
          .replace(
            '#include <begin_vertex>',
            `
        float vapour=step(1.5,droplet.z);
        float flight=sqrt(8.*max(.025,impulse.y)/9.81);
        float u=fract(seconds/(flight*(1.+vapour*.67))+droplet.x);
        vec3 arc=impulse*vec3(u,mix(4.*u*(1.-u),u*(1.35-.35*u),vapour),u);
        arc.xz+=breeze*(u*u*flight*.019)*(1.+2.61*vapour);
        vec3 transformed=position+arc;
        float gain=droplet.z<.5?.86:droplet.z<1.5?.54:.166;
        plume=vec3(gain*sin(3.14159265*u)*(1.-.91*still),droplet.z,6.28*droplet.x+u*5.);
      `,
          )
          .replace(
            'gl_PointSize = size;',
            'gl_PointSize = droplet.y * (1.1 + .68 * vapour*u)*projectionMatrix[1][1];',
          )
          .replace(
            '#include <logdepthbuf_vertex>',
            'gl_PointSize=clamp(gl_PointSize,1.12,154.);\n#include <logdepthbuf_vertex>',
          )
      shader.fragmentShader =
        vars +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec2 q=gl_PointCoord*2.-1.;
        float d=length(q);
        float shape=1.-smoothstep(.19,1.,d);
        if(plume.y>.5) {
           float diffuseMist=sin(8.*q.x+5.*q.y+plume.z)*sin(11.*q.y-3.*q.x-plume.z*.75);
           shape=pow(max(0.,1.-d+.103*diffuseMist),1.53);
        }
        diffuseColor.a*=plume.x*shape;
        outgoingLight*=day;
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
