import * as T from 'three'
import { CUP, R, contains, patchAt, planeY, type Course, type Face } from '../../course/geometry'
import { DEG, distance, point, type Point } from '../../course/model'
import type { Ball } from '../../simulation/physics'
import type { Detail } from '../types'
import type { Materials } from './library'
import type { contact } from './contact'
import { finishOf } from '../../course/contour'
import { groundColour } from './pigment'
import { ballContact, teeSpan } from './ground'

// A repeatable field anchored in integer world cells. It must not move
// with the eye or change as a player orbits one particular shot.
function hash(x: number, z: number) {
  let h = (Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495)) | 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}

export class PilePatch {
  private n: number
  private count: number
  private step: number
  readonly roots: T.InstancedBufferAttribute
  readonly bed: T.InstancedBufferAttribute
  readonly shade: T.InstancedBufferAttribute
  private elevations: Float64Array
  private chosen: (Face | undefined)[]
  constructor(fine: boolean) {
    this.step = fine ? 1 / 29 : 1 / 19
    this.n = Math.ceil(4.44 / this.step)
    this.count = this.n * this.n
    this.elevations = new Float64Array(this.count)
    this.chosen = new Array(this.count)
    const attr = (k: number) =>
      new T.InstancedBufferAttribute(new Float32Array(this.count * k), k).setUsage(T.DynamicDrawUsage)
    this.roots = attr(4)
    this.bed = attr(4)
    this.shade = attr(3)
  }
  seed(c: Course, focus: Point) {
    const { n, step, chosen, elevations } = this
    const ix = Math.floor(focus.x / step) - Math.floor(n / 2)
    const iz = Math.floor(focus.z / step) - Math.floor(n / 2)
    const center = focus.y - R
    const tee = c.tee,
      cs = Math.cos(tee.yaw * DEG),
      sn = Math.sin(tee.yaw * DEG),
      span = teeSpan(c)
    const last = n - 1
    chosen.fill(undefined)
    const inlays = c.hole.parts.some(
      (p) => p.kind === 'inlay' && (p.surface === 'felt' || p.surface === 'rough' || !p.surface),
    )
    // Scan each triangle once across the nearby lattice. On an intricate
    // green, per-root searches through hundreds of faces cause large stalls.
    for (const f of c.faces) {
      if (f.roof || (!inlays && f.surface !== 'felt' && f.surface !== 'rough')) continue
      const { a, b, c: d } = f
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, d.x) / step) - ix)
      const x1 = Math.min(last, Math.floor(Math.max(a.x, b.x, d.x) / step) - ix)
      const z0 = Math.max(0, Math.floor(Math.min(a.z, b.z, d.z) / step) - iz)
      const z1 = Math.min(last, Math.floor(Math.max(a.z, b.z, d.z) / step) - iz)
      if (x0 > x1 || z0 > z1) continue
      for (let j = z0; j <= z1; j++)
        for (let i = x0; i <= x1; i++) {
          const k = i + n * j
          const h = hash(ix + i, iz + j)
          const x = (ix + i + (h & 1023) / 1024) * step
          const z = (iz + j + ((h >>> 10) & 1023) / 1024) * step
          if (!contains(f, x, z)) continue
          const y = planeY(f, x, z)
          if (
            Math.abs(y - center) > 0.88 ||
            (chosen[k] && Math.abs(elevations[k] - center) <= Math.abs(y - center))
          )
            continue
          elevations[k] = y
          chosen[k] = f
        }
    }
    const colors = new Map<Face['owner'], T.Color>()
    let size = 0
    for (let k = 0; k < this.count; k++) {
      const f = chosen[k]
      if (!f) continue
      const i = ix + (k % n),
        j = iz + Math.floor(k / n),
        h = hash(i, j)
      const x = (i + (h & 1023) / 1024) * step,
        z = (j + ((h >>> 10) & 1023) / 1024) * step
      const y = elevations[k]
      if (Math.abs(y - c.cup.y) < 0.085 && (x - c.cup.x) ** 2 + (z - c.cup.z) ** 2 < (CUP + 0.019) ** 2)
        continue
      const u = x - tee.x,
        v = z - tee.z
      if (
        Math.abs(tee.y - y) < 0.31 &&
        (Math.abs(u * cs + v * sn) - span) ** 2 + (v * cs - u * sn) ** 2 < 0.073 ** 2
      )
        continue
      const patch = patchAt(c, x, y, z)
      const material = finishOf(patch) ?? f.surface
      if (material !== 'felt' && material !== 'rough') continue
      const rough = material === 'rough'
      const owner = patch ?? f.owner
      let col = colors.get(owner)
      if (!col) {
        col = new T.Color(groundColour(c, f, patch))
        colors.set(owner, col)
      }
      this.roots.setXYZW(size, x, patch ? (patch.drape ? y : patch.y) + 0.003 : y, z, (h >>> 20) / 4096)
      this.bed.setXYZW(size, f.dx, f.dz, rough ? 1 : 0, hash(j + 19, 83 - i) / 4294967296)
      this.shade.setXYZ(size, col.r, col.g, col.b)
      size++
    }
    for (const attr of [this.roots, this.bed, this.shade]) {
      attr.clearUpdateRanges()
      if (size) attr.addUpdateRange(0, size * attr.itemSize)
      attr.needsUpdate = true
    }
    return size
  }
}

const attributes = `
${ballContact}
attribute vec4 ngRoot, ngBed;
attribute vec3 ngShade;
uniform vec3 ngLie;
uniform float ngClock,ngOpen;
uniform vec2 ngGust;
varying vec3 ngTuft;
varying vec3 ngFoot;
`
const blades = `
  float high=ngBed.z;
  float life=ngRoot.w;
  float id=position.z;
  float seed=fract(life*1.83+ngBed.w*7.7+id*.718);
  float heading=ngBed.w*6.283185+id*2.39996;
  vec2 outwards=vec2(cos(heading),sin(heading));
  vec2 across=vec2(outwards.y,-outwards.x);
  float d=distance(ngRoot.xyz,ngLie);
  float reach=(1.-smoothstep(.97,1.56,d))*ngOpen;
  float squash=smoothstep(.047,.108,d);
  float fibre=position.y;
  float cutting=sin(ngRoot.x*1.93+ngRoot.z*3.21);
  float sway=sin(ngClock*3.18+ngRoot.x*4.+ngRoot.z*6.);
  float height=mix(.0042,.022,high)*(.54+seed*.88)*reach*squash;
  float width=mix(.00132,.00226,high)*(.72+life*.49)*reach*squash;
  vec2 lean=outwards*(.18+life*.63)+vec2(.52,.855)*cutting*.37;
  lean+=ngGust*(.0079+.031*high)*(.78+.36*sway);
  vec2 foot=outwards*mix(.0111,.008,high)*(.64+seed*.66);
  vec2 delta=foot+across*width*position.x+lean*fibre*height;
  float lift=dot(ngBed.xy,delta)+height*fibre-.00031;
  vec3 transformed=ngRoot.xyz+vec3(delta.x,lift,delta.y);
  float bright=(.61+fibre*.92)*(.67+life*.47+seed*.34)*(.886+.117*cutting);
  vec2 ballLight=ngBallLight(ngRoot.xyz);
  ngTuft=ngShade*bright*vec3(.94+fibre*.22,.91,.779+life*.18);
  ngTuft*=ballLight.x*mix(.56,1.,ballLight.y);
  ngFoot=vec3(ngRoot.xz,high);
`

function material(
  kit: Materials,
  plan: ReturnType<typeof contact>,
  lie: T.Vector3,
  visible: { value: number },
) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide })
  m.customProgramCacheKey = () => 'ng-pile'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, kit.uniforms, plan, { ngLie: { value: lie }, ngOpen: visible })
    shader.vertexShader =
      attributes +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 objectNormal=normalize(vec3(-ngBed.x,1.,-ngBed.y));`,
        )
        .replace('#include <begin_vertex>', blades)
    shader.fragmentShader =
      `
      uniform sampler2D ngContact,ngGrass;
      uniform vec4 ngPlan;
      uniform float ngLantern;
      varying vec3 ngTuft,ngFoot;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 st=(ngFoot.xy+ngPlan.xy)*ngPlan.zw;
        vec3 mark=texture2D(ngContact,st).rgb;
        float g=texture2D(ngGrass,ngFoot.xy*mix(1.13,.53,ngFoot.z)).g;
        diffuseColor.rgb=ngTuft*max(.32,1.08+1.72*(g-.45))*max(.33,1.-mark.r*.89);
      `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal*=faceDirection;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight+=diffuseColor.rgb*(vec3(.036,.064,.043)+ngLantern*mark.g*vec3(2.25,1.04,.27));
        #include <opaque_fragment>
      `,
        )
  }
  return m
}

/** One draw call, allocated only when the camera comes close to a green.
 * The visible radius fits inside the cached area at all times. Camera orbit
 * and pulling the ball do not regenerate or displace the roots. */
export function makePile(
  group: T.Group,
  c: Course,
  detail: Detail,
  kit: Materials,
  plan: ReturnType<typeof contact>,
) {
  if (
    detail === 'low' ||
    (!c.faces.some((f) => !f.roof && (f.surface === 'felt' || f.surface === 'rough')) &&
      !c.hole.parts.some((p) => p.kind === 'inlay'))
  )
    return
  const lie = new T.Vector3(),
    visible = { value: 1 }
  let centre: Point | undefined
  let patch: PilePatch, mesh: T.Mesh<T.InstancedBufferGeometry, T.MeshLambertMaterial> | undefined
  const prepare = () => {
    patch = new PilePatch(detail === 'high')
    const geometry = new T.InstancedBufferGeometry()
    const vertices: number[] = []
    for (let i = 0; i < (detail === 'high' ? 4 : 3); i++) vertices.push(-1, 0, i, 1, 0, i, 0, 1, i)
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('ngRoot', patch.roots)
    geometry.setAttribute('ngBed', patch.bed)
    geometry.setAttribute('ngShade', patch.shade)
    const blades = new T.Mesh(geometry, material(kit, plan, lie, visible))
    blades.frustumCulled = false
    blades.receiveShadow = true
    group.add(blades)
    return blades
  }
  return (b: Ball, close: boolean) => {
    if (mesh) mesh.visible = false
    if (!close) return
    const speed = Math.hypot(b.vx, b.vy, b.vz)
    visible.value = 1 - T.MathUtils.smoothstep(speed, 0.46, 1.46)
    if (!visible.value) return
    lie.set(b.x, b.y - R, b.z)
    if (!centre || distance(centre, b) > 0.535 || Math.abs(centre.y - b.y) > 0.49) {
      mesh ??= prepare()
      mesh.geometry.instanceCount = patch.seed(c, b)
      centre = point(b.x, b.y, b.z)
    }
    if (mesh) mesh.visible = mesh.geometry.instanceCount > 0
  }
}
