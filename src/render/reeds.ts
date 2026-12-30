import * as T from 'three'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { tint, v3, type Paint } from './art'
import type { Materials } from './surfaces/library'
import type { Detail } from './types'

type Grass = 'marram' | 'rush'
/** A grass hummock in metres, instanced after tessellation. Seed heads and
 * tips share the stem's motion weights. The root is fixed in the terrain. */
function tussock(species: Grass, detail: Detail) {
  const pos: number[] = [],
    colors: number[] = [],
    flex: number[] = [],
    indices: number[] = []
  const rnd = seeded(species === 'marram' ? 7719 : 68413)
  const rush = species === 'rush',
    low = detail === 'low',
    high = detail === 'high'
  const node = (p: Point, c: T.Color, w: number, phase: number) => {
    const i = pos.length / 3
    pos.push(p.x, p.y, p.z)
    colors.push(c.r, c.g, c.b)
    flex.push(w, phase)
    return i
  }
  const span = (a: Point, b: Point, h: number, yaw: number, side: number) =>
    offset(point(a.x + h * (b.x - a.x), a.y + h * (b.y - a.y), a.z + h * (b.z - a.z)), yaw, 0, side)
  const blades = low ? 19 : high ? 48 : 32
  for (let i = 0; i < blades; i++) {
    const a = 137.507 * i + rnd() * 14
    const u = Math.sqrt(rnd())
    const root = offset(point(), a, u * 0.178, 0, -0.013)
    const len = (rush ? 0.73 : 0.64) + 0.365 * rnd()
    const reach = (rush ? 0.078 : 0.142) + (0.22 + 0.291 * rnd()) * u
    const hue = tint(
      rush ? (i % 4 ? '#809441' : '#acaa55') : i % 5 ? '#90984c' : '#d6b465',
      0.57 + 0.934 * rnd(),
    )
    const phase = rnd() * 6.28
    const bend = (0.21 + 0.53 * rnd()) * u * (rush ? 0.79 : 1.04)
    const side = rnd() - 0.5
    const width = (rush ? 0.0128 : 0.0087) * (1.12 + rnd() * 0.81) * (low ? 1.52 : high ? 1 : 1.22)
    const n = low ? 2 : high ? 4 : 3
    let l = -1,
      r = -1
    for (let j = 0; j <= n; j++) {
      const v = j / n
      const axis = offset(
        root,
        a,
        len * (0.053 * v + reach * v * v),
        len * v * v * side * 0.17,
        len * v * (1 - bend * v * v),
      )
      const half = width * (1 - v ** 1.73) * (0.81 + 0.2 * Math.sin(Math.PI * v))
      const across = a + 36 + v * side * 165
      const pigment = tint(hue, 0.274 + v * 1.1 + 0.319 * Math.sin(v * Math.PI))
      const w = len * v * v * (0.59 + 0.42 * u)
      const left = node(offset(axis, across, 0, -half), pigment, w, phase)
      if (j > 0) indices.push(l, r, left)
      if (j < n) {
        const right = node(offset(axis, across, 0, half), tint(pigment, 0.65 + 0.16 * v), w, phase)
        if (j > 0) indices.push(left, r, right)
        l = left
        r = right
      }
    }
  }

  for (let i = 0; i < (rush ? 1 : low ? 1 : high ? 3 : 2); i++) {
    const a = i * 137.5 + rnd() * 55
    const root = offset(point(), a, 0.13 * rnd())
    const h = (rush ? 0.67 : 0.682) + rnd() * 0.32
    const phase = rnd() * 6.28
    const base = offset(root, a, 0.082 + rnd() * 0.131, 0, h)
    const end = offset(
      base,
      a,
      rush ? 0.021 : 0.073 + rnd() * 0.092,
      0,
      rush ? 0.186 : 0.064 + rnd() * 0.085,
    )
    const rings = rush ? [0, 0.09, 0.38, 0.84, 1] : [0, 0.21, 0.53, 0.78, 1]
    const stalk = tint(rush ? '#9ea14f' : '#bcaa5b')
    const gold = tint(rush ? '#713d21' : '#d5af59', 0.72 + 0.65 * rnd())
    const n = low ? 3 : rush ? 6 : 4
    let old = -1
    const ring = (q: Point, r: number, w: number, c: T.Color) => {
      const index = pos.length / 3
      for (let j = 0; j < n; j++) {
        const theta = (j * 360) / n
        node(offset(q, theta, r), tint(c, 0.87 + 0.183 * Math.sin(theta * DEG)), w, phase)
        if (old >= 0) {
          const k = (j + 1) % n
          indices.push(old + j, index + j, old + k, index + j, index + k, old + k)
        }
      }
      old = index
    }
    const rad = rush ? 0.006 : 0.005
    ring(root, rad, 0, tint(stalk, 0.359))
    ring(span(root, base, 0.678, a, 0), rad * 0.83, h * 0.36, stalk)
    ring(base, rad * 0.66, h * 0.91, stalk)
    for (const v of rings) {
      const shape = rush ? (v === 1 ? 0.26 : v === 0 ? 0.34 : 1) : 0.19 + 0.81 * Math.sin(Math.PI * v)
      const w = h * 0.91 + 0.224 * v
      ring(span(base, end, v, a, 0), shape * (rush ? 0.0151 : 0.012), w, tint(gold, 0.687 + 0.5 * v))
      if (!rush && !low && v > 0 && v < 1) {
        for (let k = 0; k < 4; k++) {
          const angle = a + 90 * k
          const j = node(offset(span(base, end, v, a, 0), angle, 0.007), gold, w, phase)
          node(
            offset(span(base, end, v + 0.092, a, 0), angle, 0.014),
            tint(gold, 1.36),
            w + 0.021,
            phase,
          )
          node(
            offset(span(base, end, v + 0.176, a, 0), angle, 0.026, 0, 0.011),
            tint(gold, 1.81),
            w + 0.036,
            phase,
          )
          indices.push(j, j + 1, j + 2)
        }
      }
    }
    if (rush) {
      ring(offset(end, a, 0.003, 0, 0.039), 0.002, h * 0.91 + 0.26, tint(stalk, 1.16))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('blade', new T.Float32BufferAttribute(flex, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export class Meadow {
  private rows: { p: Point; size: number; colour: Paint }[] = []
  constructor(
    private species: Grass,
    private detail: Detail,
  ) {}
  add(p: Point, size: number, colour: Paint = 0xffffff) {
    this.rows.push({ p, size, colour })
  }
  build() {
    if (!this.rows.length) return new T.Group()
    const group = new T.Group()
    const rows = [...this.rows].sort((a, b) => b.size - a.size)
    const limit = this.detail === 'high' ? 92 : this.detail === 'medium' ? 119 : 0
    // Close, large clumps take the detailed mesh. Very small ones can share
    // a faster template without losing their silhouette or wind response.
    if (limit) group.add(this.batch(rows.slice(0, limit), this.detail))
    if (rows.length > limit)
      group.add(this.batch(rows.slice(limit), this.detail === 'high' ? 'medium' : 'low'))
    return group
  }
  private batch(rows: typeof this.rows, detail: Detail) {
    const geo = tussock(this.species, detail)
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    mat.userData.meadow = true
    const mesh = new T.InstancedMesh(geo, mat, rows.length)
    const rnd = seeded(4072)
    const m = new T.Matrix4(),
      scale = new T.Vector3(),
      v = new T.Quaternion(),
      a = new T.Euler()
    for (const [i, { p, size, colour }] of rows.entries()) {
      scale.set(size * (0.82 + 0.39 * rnd()), size, size * (0.85 + 0.36 * rnd()))
      v.setFromEuler(a.set((rnd() - 0.5) * 0.216, rnd() * 6.28, (rnd() - 0.5) * 0.213))
      mesh.setMatrixAt(i, m.compose(v3(p), v, scale))
      mesh.setColorAt(i, tint(colour, 0.81 + 0.42 * rnd()))
    }
    mesh.castShadow = detail === 'high'
    mesh.receiveShadow = true
    return mesh
  }
}

export function reedMaterial(mesh: T.Mesh, mat: T.MeshLambertMaterial, kit: Materials) {
  const tulip = mat.userData.tulip
  const bind = (m: T.Material, depth: boolean) => {
    m.customProgramCacheKey = () => (tulip ? 'ng-tulip' : 'ng-reed') + (depth ? '-z' : '')
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, kit.uniforms)
      shader.vertexShader =
        (tulip ? '#define NG_TULIP\n' : '') +
        `
        attribute vec2 blade;
        uniform vec2 ngGust;
        uniform float ngClock;
        #ifdef NG_TULIP
          attribute vec2 petal;
          varying vec2 vPetal;
        #endif
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 root=instanceMatrix[3].xyz;
        #ifdef NG_TULIP
          // A stable variation in opening, from a tight bud to a flared cup.
          float opening=sin(dot(root.xz,vec2(48.76,35.81)));
          transformed.xz+=(position.xz-vec2(.013,0.))*petal.y*petal.y*.31*opening;
          vPetal=petal;
        #endif
        vec3 localWind=vec3(ngGust.x,0.,ngGust.y)*mat3(instanceMatrix);
        float speed=length(ngGust);
        localWind/=max(length(localWind),.001);
        float wave=sin(ngClock*1.85+root.x*1.16+root.z*.726)+.351*sin(ngClock*3.47+blade.y);
        float press=(.086+.0391*wave)*min(3.,sqrt(speed));
        transformed+=(localWind-vec3(0.,press*.64,0.))*blade.x*press;
      `,
        )
      if (!depth)
        shader.fragmentShader =
          (tulip ? '#define NG_TULIP\nvarying vec2 vPetal;\n' : '') +
          'uniform vec3 ngDisc;uniform float ngDay;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
        vec3 back=normalize(mat3(viewMatrix)*ngDisc);
        float rim=pow(max(0.,dot(-normalize(vViewPosition),back)),3.);
        outgoingLight+=vec3(1.,.945,.684)*diffuseColor.rgb*(.148+.56*rim)*(.26+.74*ngDay);
        #ifdef NG_TULIP
          // Fine radial streaks disappear before they alias in distant rows.
          float vein=4.2*vPetal.x+.16*sin(4.3*vPetal.y);
          float resolved=1.-smoothstep(.19,.62,fwidth(vein));
          float silk=cos(6.283*vein)*resolved*smoothstep(.04,.44,vPetal.y);
          outgoingLight*=1.+.115*silk;
          outgoingLight+=diffuseColor.rgb*vec3(.24,.119,.052)*vPetal.y*vPetal.y*rim;
        #endif
        #include <opaque_fragment>
      `,
          )
    }
  }
  bind(mat, false)
  if (mesh.castShadow) {
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
    bind(depth, true)
    mesh.customDepthMaterial = depth
  }
}
