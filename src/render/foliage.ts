import * as T from 'three'
import { offset, seeded, type Point } from '../course/model'
import { Art, place, tint, type Paint } from './art'
import { cherrySurface } from './objects/sakura'
import type { Detail } from './types'
import type { Materials, Species } from './surfaces/library'

/** One indexed buffer per species. Boughs fan out from a woody stem. Each is
 * curved in both directions, has its own pitch and stays rooted in crosswind.
 * These are surfaces in world space, never rotated to face the camera. */
export class Foliage {
  private positions: number[] = []
  private uv: number[] = []
  private colours: number[] = []
  private flex: number[] = []
  private indices: number[] = []
  private rand = seeded(1331)
  constructor(
    private species: Species,
    private detail: Detail,
    private dyed = false,
  ) {}
  private bough(
    p: Point,
    yaw: number,
    run: number,
    rise: number,
    width: number,
    arch: number,
    pigment: Paint,
    amplitude: number,
  ) {
    const first = this.positions.length / 3,
      slender = this.species === 'spruce',
      cherry = this.species === 'sakura' && !this.dyed
    const across = cherry && this.detail === 'high' ? 3 : 2,
      length = this.detail === 'high' && !slender ? 3 : 2
    const gust = this.rand() * 6.28,
      twist = this.rand() - 0.5
    const sway = this.rand() * 0.23 - 0.115
    const reflect = this.rand() < 0.5
    const shade = tint(pigment)
    for (let i = 0; i <= length; i++) {
      const v = i / length,
        belly = 4 * v * (1 - v)
      for (let j = 0; j <= across; j++) {
        const s = j / across - 0.5
        const curl = cherry ? 0.064 * Math.sin(gust + 4 * v + s * 8) - 0.59 * s * s : 0
        const tip = offset(
          p,
          yaw,
          run * v + width * (twist * s * v * 0.24 + Math.abs(s) * 0.27),
          width * (s + v * v * sway),
          rise * v + arch * belly + width * (twist * s * 0.39 - Math.abs(s) * 0.156 + curl),
        )
        this.positions.push(tip.x, tip.y, tip.z)
        this.uv.push(reflect ? 0.5 - s : 0.5 + s, v)
        this.flex.push(gust, amplitude * v * v)
        const light = 0.49 + v * 0.74 + 0.15 * belly
        this.colours.push(shade.r * light, shade.g * light, shade.b * light)
        if (i < length && j < across) {
          const a = first + i * (across + 1) + j,
            b = a + across + 1
          this.indices.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }
  }
  tuft(p: Point, size: number, count: number, paint: Paint = 0xffffff) {
    const grass = this.species === 'marram',
      cherry = this.species === 'sakura' && !this.dyed,
      spray = this.species === 'spray'
    const n = Math.max(
      2,
      Math.round(count * (this.detail === 'low' ? 0.55 : this.detail === 'medium' ? 0.8 : 1)),
    )
    const start = this.rand() * 360
    for (let i = 0; i < n; i++) {
      const a = i * 137.506 + start
      const root = offset(p, a, size * this.rand() * 0.14, 0, -0.055 * size)
      const scale = size * (0.72 + this.rand() * 0.46)
      const run = scale * (grass ? 0.06 + this.rand() * 0.17 : 0.22 + this.rand() * 0.55)
      const h = scale * (grass ? 0.96 : 0.92 - ((cherry ? 0.569 : 0.45) * run) / scale)
      const color = tint(paint, 0.72 + this.rand() * 0.52)
      this.bough(
        root,
        a,
        run,
        h,
        scale * (0.86 + this.rand() * 0.232),
        scale * (grass ? 0.042 : cherry ? 0.194 : 0.163),
        color,
        scale * (spray ? 0.134 : grass ? 0.159 : 0.071),
      )
    }
  }
  /** A ten-spoke cup around a fixed calyx. The five pitches turn up at
   * the petal seams. UVs outside the branch tile use the flower mask. */
  blossom(p: Point, yaw: number, pitch: number, r: number, cup: number, colour: T.Color) {
    const first = this.positions.length / 3
    const gust = yaw * 0.073 + pitch * 4.1
    this.positions.push(p.x, p.y, p.z)
    this.colours.push(colour.r, colour.g, colour.b)
    this.flex.push(gust, 0)
    this.uv.push(2.5, 0.5)
    const cs = Math.cos(pitch),
      sn = Math.sin(pitch)
    for (let k = 0; k < 10; k++) {
      const t = (Math.PI * k) / 5
      const x = Math.cos(t + gust),
        y = Math.sin(t + gust)
      const lift = cup + (k % 2 ? 0.19 : 0) + 0.11 * Math.sin(t * 3 + gust)
      const q = offset(p, yaw, r * (lift * cs - y * sn), r * x, r * (lift * sn + y * cs))
      this.positions.push(q.x, q.y, q.z)
      this.colours.push(colour.r, colour.g, colour.b)
      this.flex.push(gust, r * 0.16)
      this.uv.push(2.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t))
      this.indices.push(first, first + 1 + k, first + 1 + ((k + 1) % 10))
    }
  }
  fir(wood: Art, p: Point, h: number, far = false, colour: Paint = 0xe4faf3) {
    const rnd = this.rand
    const lean = (rnd() - 0.5) * 0.11
    const base = place(p, 0, -0.035 * h)
    const tip = place(p, lean * h, h * 0.96)
    wood.beam(base, tip, 0.037 * h, '#573d2c', 'taper')
    const n = far
      ? this.detail === 'low'
        ? 5
        : 10
      : this.detail === 'high'
        ? 38
        : this.detail === 'medium'
          ? 23
          : 13
    const dir = 360 * rnd()
    for (let i = 0; i < n; i++) {
      const t = i / n,
        y = 0.138 + 0.827 * t
      const at = place(p, h * lean * y, h * y)
      const color = tint(colour, 0.98 + 0.4 * rnd() + 0.63 * t)
      const scale = h * (0.293 - 0.18 * t) * (0.759 + 0.37 * rnd()) * (far ? 1.22 : 1)
      this.bough(
        at,
        dir + 137.508 * i,
        scale * (0.92 - 0.32 * t),
        scale * (0.23 + 0.6 * t),
        scale * (far ? 1.36 : 1.04),
        scale * (0.056 + 0.128 * rnd()),
        color,
        scale * 0.092,
      )
    }
  }
  /** Curved, folded and twisted along a central rib. The root is fixed in
   * the trunk while the wind displacement grows towards the tips. */
  coconut(p: Point, h: number, yaw: number, rnd: () => number, detail: boolean) {
    const n = detail ? 22 : 14,
      length = detail ? 13 : 7,
      across = detail ? 6 : 4
    for (let k = 0; k < n; k++) {
      const heading = yaw + k * 137.508 + rnd() * 18,
        u = k / n
      const elevated = u > 0.8
      const span = h * (elevated ? 0.168 + 0.157 * rnd() : 0.369 + 0.169 * rnd())
      const width = span * (elevated ? 0.455 : 0.326) * (0.847 + rnd() * 0.245)
      const lift = 0.585 + u ** 2 * 1.278,
        sag = 0.89 + 0.38 * rnd()
      const gust = rnd() * 6.28,
        twist = rnd() - 0.5,
        lean = rnd() - 0.5,
        flip = rnd() > 0.5
      const color = tint(
        k < 2 ? 0xc79962 : k % 5 ? 0x95b6c4 : 0xc2b09a,
        0.53 + 0.549 * u + 0.39 * rnd(),
      )
      const base = (v: number) =>
        offset(
          p,
          heading,
          v * span,
          (Math.sin(v * 4.85) * 0.028 + lean * v * v * 0.24) * span,
          (lift - sag * v) * span * v,
        )
      if (detail && this.detail === 'high') {
        this.feather(base, heading, span, width, gust, flip, twist, color, elevated, k)
        continue
      }
      const first = this.positions.length / 3
      for (let i = 0; i <= length; i++) {
        const v = i / length
        const origin = base(v)
        for (let j = 0; j <= across; j++) {
          const s = j / across - 0.5
          const drop = width * (0.53 * Math.abs(s) + s * s * 0.92)
          const b = offset(
            origin,
            heading,
            width * (0.21 + 0.171 * Math.sin(v * 4.8)) * Math.abs(s),
            s * width,
            twist * s * width * (0.35 + v) - drop,
          )
          this.positions.push(b.x, b.y, b.z)
          this.uv.push(flip ? 0.5 - s : 0.5 + s, v)
          this.flex.push(gust + 1.23 * v, span * v * v * 0.077)
          const light = 0.37 + 0.61 * v + 0.34 * Math.sin(v * Math.PI) + 0.26 * Math.abs(s)
          this.colours.push(color.r * light, color.g * light, color.b * light)
          if (i < length && j < across) {
            const a = first + i * (across + 1) + j,
              b = a + across + 1
            this.indices.push(a, a + 1, b, b, a + 1, b + 1)
          }
        }
      }
    }
  }
  private feather(
    base: (v: number) => Point,
    heading: number,
    span: number,
    width: number,
    gust: number,
    flip: boolean,
    twist: number,
    color: T.Color,
    elevated: boolean,
    k: number,
  ) {
    // A central rib carries two ranks of individually drooping leaflets.
    // Map each blade back onto the frond texture. No facing-camera quads.
    const variable = seeded((k + 4) * 7417 + Math.round(gust * 6009))
    const pieces = elevated ? 22 : 34
    const node = (q: Point, v: number, across: number, free: number, tone: number, flap: number) => {
      const index = this.positions.length / 3
      this.positions.push(q.x, q.y, q.z)
      this.uv.push(0.5 + (flip ? -across : across), v)
      this.flex.push(gust + 1.23 * v + free * flap, span * (v * v * 0.073 + free * 0.017))
      const receive = (0.463 + 0.53 * v + 0.384 * Math.sin(v * Math.PI) + free * 0.183) * tone
      this.colours.push(color.r * receive, color.g * receive, color.b * receive)
      return index
    }
    const rib = this.positions.length / 3
    for (let i = 0; i <= pieces; i++) {
      const v = i / pieces,
        q = base(v)
      for (const sign of [-1, 1]) {
        const u = sign * (0.019 - 0.015 * v)
        node(offset(q, heading, 0, width * u), v, u, 0, 1.19, 0)
      }
      if (i > 0) {
        const r = rib + 2 * (i - 1)
        this.indices.push(r, r + 1, r + 2, r + 2, r + 1, r + 3)
      }
    }
    for (const sign of [-1, 1]) {
      let fan = 0
      for (let i = 2; i < pieces; i++) {
        const start = i / pieces
        const v = start + 0.39 / pieces
        const spread = Math.sin(Math.PI * (0.03 + 0.965 * v)) ** 0.683
        if (i % 4 === 2 || variable() < 0.17) fan = variable() - 0.5
        const spreadAlong = 0.109 + v * 0.54 + 0.318 * fan + 0.104 * variable()
        const tip = spread * (0.91 + 0.23 * variable() + fan * 0.112) * (variable() < 0.054 ? 0.68 : 1)
        const a = variable() - 0.5,
          flutter = variable() - 0.5
        const brightness = 0.82 + 0.382 * variable() - 0.17 * fan
        const run = width * tip
        const slant = twist * sign * (v + 0.38) * 0.395
        const segment = (fraction: number, shift: number) => {
          const here = start + (shift + 0.445) / pieces
          const spread = fraction * run
          const across = sign * (width * (0.013 - 0.011 * v) + spread * (0.514 - 0.121 * fraction))
          const y = spread * (0.098 - 0.472 * fraction + 0.138 * a + slant - 0.129 * fan)
          const q = offset(base(here), heading, spread * spreadAlong, across, y)
          const vn = Math.min(0.997, here + fraction * 0.092 * tip)
          return node(
            q,
            vn,
            sign * (0.01 + 0.399 * tip * fraction),
            fraction,
            brightness * (0.96 + 0.141 * fraction),
            0.618 * flutter,
          )
        }
        const a0 = rib + 2 * i + (sign > 0 ? 1 : 0),
          b0 = a0 + 2
        const a1 = segment(0.576, -0.48),
          b1 = segment(0.576, 0.52)
        const end = segment(1, 0)
        if (sign > 0) this.indices.push(a0, a1, b0, b0, a1, b1, a1, end, b1)
        else this.indices.push(a0, b0, a1, b0, b1, a1, a1, b1, end)
      }
    }
  }
  drape(p: Point, yaw: number, span: number, drop: number) {
    if (drop < 0.14) return
    this.bough(p, yaw, span * 0.37, -drop, span * 1.18, span * 0.04, 0x86bea7, span * 0.018)
    this.bough(p, yaw - 13, span * 0.46, -drop * 0.73, span * 0.56, span * 0.17, 0xc0d898, span * 0.059)
  }
  crown(q: Point, yaw: number, size: number, amount: number, tone: Paint) {
    for (let j = 0; j < amount; j++) {
      const a = yaw + (j === 0 ? 0 : j === 1 ? -71 : 79)
      const spread = size * (0.87 + 0.34 * this.rand())
      const p = offset(q, a, spread * 0.026, 0, -0.52 * spread)
      this.bough(p, a, 0.29 * spread, 1.39 * spread, 2.2 * spread, 0.09 * spread, tone, 0.039 * spread)
    }
  }
  build(castShadow = true) {
    if (!this.indices.length) return new T.Group()
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geo.setAttribute('flex', new T.Float32BufferAttribute(this.flex, 2))
    geo.computeVertexNormals()
    const mat = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      alphaToCoverage: this.detail === 'high',
      alphaTest: this.species === 'marram' ? 0.271 : this.species === 'frond' ? 0.376 : 0.364,
    })
    mat.userData.dyed = this.dyed
    mat.userData.species = this.species
    const mesh = new T.Mesh(geo, mat)
    // On Medium retain the cut-out shadows of near overhanging branches.
    // Far groves opt out explicitly when built.
    mesh.castShadow =
      castShadow &&
      (this.detail === 'high' ||
        (this.detail === 'medium' && ['spray', 'sakura', 'frond'].includes(this.species)))
    mesh.receiveShadow = castShadow
    // The alpha-tested foreground can mask the much denser distant canopy.
    mesh.renderOrder = castShadow ? -4 : -1
    return mesh
  }
}

/** Alpha cutout and wind deformation must be identical in both shadow and colour passes. */
export function leafMaterial(mesh: T.Mesh, mat: T.MeshLambertMaterial, kit: Materials) {
  const map = kit.sheet(mat.userData.species)
  if (!map) {
    // Studio may add the first plant of a new species in a synchronous edit.
    mesh.visible = false
    let detached = false
    const discard = () => {
      detached = true
    }
    mat.addEventListener('dispose', discard)
    void kit.loadSheet(mat.userData.species).then(
      () => {
        mat.removeEventListener('dispose', discard)
        if (!detached && kit.sheet(mat.userData.species)) {
          leafMaterial(mesh, mat, kit)
          mesh.visible = true
        }
      },
      () => mat.removeEventListener('dispose', discard),
    )
    return
  }
  mat.map = map
  const palm = mat.userData.species === 'frond'
  const cherry = !mat.userData.dyed && mat.userData.species === 'sakura'
  const blossom = mat.userData.species === 'sakura' || mat.userData.species === 'bougainvillea'
  const bind = (m: T.Material, depth: boolean) => {
    m.customProgramCacheKey = () =>
      (depth ? 'ng-bough-z' : 'ng-bough') +
      (palm ? '-palm' : cherry ? '-sakura' : blossom ? '-bloom' : '') +
      (mat.userData.dyed ? '-dyed' : '')
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, kit.uniforms)
      shader.vertexShader =
        `
        attribute vec2 flex;
        uniform float ngClock;
        uniform vec2 ngGust;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float wave=sin(ngClock*1.824+flex.x)+.43*sin(ngClock*3.48+flex.x*.716);
        transformed.xz+=flex.y*ngGust*(.115+.063*wave);
        ${
          palm
            ? `
          float air=min(6.,length(ngGust));
          float flutter=sin(ngClock*4.781+8.64*flex.x+uv.y*4.17);
          float vane=sin(ngClock*1.381+flex.x*3.47);
          float edge=abs(uv.x-.5);
          transformed.y+=flex.y*air*(.067*vane+edge*.15*flutter);
          transformed.xz+=flex.y*vec2(ngGust.y,-ngGust.x)*(.071*vane+edge*.076*flutter);
        `
            : `
          // A rolling gust curls the two sides at different times. The
          // base stays pinned and the depth pass sees the same silhouette.
          float drift=sin(ngClock*2.6+dot(position.xz,vec2(.73,.41))+uv.x*2.1);
          float air=min(4.,length(ngGust));
          transformed.y+=flex.y*air*(.064*drift+.044*wave);
          transformed.xz+=flex.y*.055*drift*vec2(-ngGust.y,ngGust.x);
        `
        }
      `,
        )
      // Preserve the silhouette and needle detail of the plant atlas,
      // but replace summer chlorophyll with a true autumn pigment.
      if (mat.userData.dyed && !depth)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          vec4 sap=texture2D(map,vMapUv);
          float value=dot(sap.rgb,vec3(.21,.72,.07));
          diffuseColor*=vec4(vec3(clamp(.22+value*2.35,.17,1.3)),sap.a);
        `,
        )
      if (cherry)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          cherrySurface(depth),
        )
      if (palm) {
        // A coconut leaflet tears from its side towards the rib. Keep the
        // rachis intact and apply the same gaps to the shadow material.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          `
          vec2 pos=vMapUv;
          float rib=abs(pos.x-.5);
          float lines=pos.y*55.-rib*(2.45+6.*pos.y);
          float seed=fract(sin(floor(lines)+step(.5,pos.x)*414.)*3518.);
          float tear=smoothstep(.02,.192,rib)*(.128+.38*smoothstep(.69,.94,seed));
          // Sample the individual gaps up close and the mean leaf area as
          // soon as a pixel spans a leaflet. Distant palms stay stable in motion.
          float footprint=clamp(fwidth(lines),.014,1.);
          float stripe=abs(fract(lines)-.5);
          float coverage=smoothstep(tear*.51-footprint*.39,tear*.51+footprint*.43,stripe);
          diffuseColor.a*=mix(coverage,1.-tear,smoothstep(.35,.91,footprint));
          #include <alphatest_fragment>
        `,
        )
      }
      if (!depth)
        shader.fragmentShader =
          `
        uniform vec3 ngDisc;
        uniform float ngDay;
      ` +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
        vec3 toSun=normalize(mat3(viewMatrix)*ngDisc);
        float transmitted=pow(max(0.,dot(-normalize(vViewPosition),toSun)),4.);
        // Lambert's incident directional light already includes visibility
        // from the shadow map. Light through a leaf must respect it too.
        float light=0.;
        #if NUM_DIR_LIGHTS > 0
          light=clamp(directLight.color.r*.28,0.,1.45);
        #endif
        float thin=mix(.53,1.29,vMapUv.y)+.41*(1.-diffuseColor.a);
        float through=thin*light*transmitted;
        ${
          cherry
            ? `
        vec3 pigment=diffuseColor.rgb;
        float silk=smoothstep(.04,.67,pigment.r);
        outgoingLight+=pigment*vec3(1.33,.97,.88)*(.277+.59*transmitted+through)*ngDay;
        outgoingLight+=vec3(.39,.181,.076)*through*silk;
        `
            : blossom
              ? `
        vec3 pigment=diffuseColor.rgb;
        outgoingLight+=pigment*vec3(1.46,.86,.92)*(.19+.58*transmitted+through)*ngDay;
        outgoingLight+=vec3(.18,.05,.024)*through*pigment.r;
        `
              : `
        outgoingLight+=diffuseColor.rgb*vec3(1.11,1.,.58)*(.071+.23*transmitted+1.31*through)*(.33+.67*ngDay);
        outgoingLight+=vec3(.14,.099,.011)*through*smoothstep(.04,.31,diffuseColor.g);
        `
        }
        #include <opaque_fragment>
      `,
          )
    }
  }
  bind(mat, false)
  if (mesh.castShadow) {
    const depth = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      map,
      alphaTest: mat.alphaTest,
      side: T.DoubleSide,
    })
    bind(depth, true)
    mesh.customDepthMaterial = depth
  }
}
