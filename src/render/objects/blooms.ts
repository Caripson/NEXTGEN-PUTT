import * as T from 'three'
import { DEG, offset, point, type Point } from '../../course/model'
import { tint, type Paint } from '../art'
import type { Materials } from '../surfaces/library'

/** One indexed flower. All blossoms share this skin, including the stalk,
 * folded leaves and an amber disc surrounded by overlapping petals. */
export function flowerGeometry(fine: boolean) {
  const position: number[] = [],
    colour: number[] = [],
    weights: number[] = [],
    surface: number[] = [],
    index: number[] = []
  const vertex = (q: Point, c: Paint, pigment = 0, side = 0, run = 0, tissue = 0) => {
    const rgb = tint(c)
    position.push(q.x, q.y, q.z)
    colour.push(rgb.r, rgb.g, rgb.b)
    weights.push(pigment)
    surface.push(side, run, tissue)
    return weights.length - 1
  }
  function bridge(first: number, columns: number, row: number, wrap = false) {
    const a = first + (row - 1) * columns,
      b = a + columns
    for (let i = 0; i < columns - (wrap ? 0 : 1); i++) {
      const j = (i + 1) % columns
      index.push(a + i, b + i, b + j, b + j, a + j, a + i)
    }
  }
  const stem = (t: number) => point(0.064 * Math.sin(t * 4.44) * t, t, 0.071 * t * t)
  const tube = fine ? 6 : 4,
    steps = fine ? 5 : 3
  for (let j = 0; j <= steps; j++) {
    const h = j / steps
    for (let i = 0; i < tube; i++)
      vertex(offset(stem(h), (i * 360) / tube, 0.014 - h * 0.006), tint('#6c983f', 0.42 + 0.38 * h))
    if (j) bridge(0, tube, j, true)
  }
  for (let leaf = 0; leaf < (fine ? 6 : 3); leaf++) {
    const h = 0.125 + leaf * (fine ? 0.123 : 0.242),
      a = leaf * 137.508
    const from = stem(h)
    const first = weights.length,
      n = fine ? 6 : 3
    const length = 0.458 - h * 0.264
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const span = 0.002 + 0.261 * Math.sin(Math.PI * t) * (0.81 + 0.12 * Math.sin(10.19 * j))
      const bend = 0.27 * t + 0.267 * Math.sin(t * Math.PI) - 0.184 * t * t
      for (let k = -1; k <= 1; k++) {
        const q = offset(
          from,
          a,
          t * length,
          length * (k * span + 0.028 * Math.sin(5.36 * t)),
          length * (bend + 0.057 * k * t - 0.226 * span * Math.abs(k)),
        )
        vertex(q, tint(k === 0 ? '#59923a' : '#195826', 0.36 + 0.97 * t), 0, k, t, -1)
      }
      if (j) bridge(first, 3, j)
    }
  }
  const head = stem(1)
  const top = (yaw: number, reach: number, side: number, y: number) => {
    const q = offset(head, yaw, reach, side, y)
    const v = q.y - head.y
    return point(
      q.x,
      head.y + 0.896 * v - 0.444 * (q.z - head.z),
      head.z + 0.896 * (q.z - head.z) + 0.444 * v,
    )
  }
  const lobes = fine ? 11 : 7
  for (let l = 0; l < lobes; l++) {
    const a = (l * 360) / lobes + Math.sin(2.14 * l) * 5
    const first = weights.length,
      rows = fine ? 7 : 3,
      half = fine ? 2 : 1
    const edge = 0.153 + 0.024 * Math.sin(49.52 * l)
    const cup = 0.036 + 0.038 * Math.cos(l * 2.7)
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      const width = 0.007 + 0.054 * Math.sin(t ** 1.36 * Math.PI * 0.986) ** 0.56
      for (let col = -half; col <= half; col++) {
        const k = col / half
        const slit = 1 - Math.abs(k)
        const spread = 0.03 + t * edge - 0.007 * t ** 4 * slit
        const y =
          cup * t -
          0.014 * Math.sin(t * 6.28) +
          0.022 * Math.cos(t * 5 + l) * t +
          0.014 * k * t * Math.sin(l) +
          0.27 * width * k * k
        const q = top(a, spread, width * k + 0.017 * t * t, y)
        const shade = 0.28 + 0.87 * t + 0.134 * slit + 0.116 * Math.cos(1.7 * l)
        vertex(q, tint('#fffaf8', shade), 0.997 - 0.086 * t ** 4, k, t, 1)
      }
      if (i) bridge(first, half * 2 + 1, i)
    }
  }
  const facets = fine ? 15 : 8
  const base = weights.length
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < facets; i++) {
      const d = (1 - r / 2) * 0.072 + 0.001
      vertex(
        top((i * 360) / facets, d, 0, 0.053 - 0.052 * (1 - r / 2) ** 2 + 0.0042 * Math.sin(i * 17.27)),
        tint(r === 0 ? '#df710e' : '#ffbe33', 0.79 + 0.41 * Math.sin(i * 5.7 + r)),
      )
    }
    if (r) bridge(base, facets, r, true)
  }
  if (fine)
    for (let i = 0; i < 29; ++i) {
      const a = i * 137.507,
        r = 0.066 * Math.sqrt(i / 29)
      const y = 0.056 - 0.045 * (i / 29)
      const k = vertex(top(a, r, 0.007, y - 0.005), '#fd9d27')
      vertex(top(a, r, -0.007, y - 0.005), '#cf6613')
      vertex(top(a, r + 0.003, 0, y + 0.016), '#ffdf67')
      index.push(k, k + 1, k + 2)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setAttribute('pigment', new T.Float32BufferAttribute(weights, 1))
  g.setAttribute('floret', new T.Float32BufferAttribute(surface, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export class Flowers {
  private matrices: T.Matrix4[] = []
  private pigment: number[] = []
  constructor(private readonly fine: boolean) {}
  bed(p: Point, h: number, rnd: () => number, color: Paint, count: number, spread = 0.36, yaw = 0) {
    const flower = new T.Object3D()
    for (let i = 0; i < count; i++) {
      const u = Math.sqrt((i + 0.25) / count),
        a = yaw + 137.508 * i
      const base = offset(p, a, h * u * spread)
      const scale = h * (0.83 - 0.259 * u + 0.364 * (rnd() - 0.5))
      const rgb = tint(color, 0.61 + rnd() * 0.55).offsetHSL(0.016 * Math.sin(i * 7.26), -0.04 * u, 0)
      flower.position.set(base.x, base.y, base.z)
      flower.scale.setScalar(scale)
      flower.rotation.set(
        0.017 + u * 0.238 + 0.18 * Math.cos(4.5 * i),
        Math.PI - a * DEG + 0.38 * Math.sin(i * 12.23),
        (rnd() - 0.5) * 0.338,
        'YXZ',
      )
      flower.updateMatrix()
      this.matrices.push(flower.matrix.clone())
      this.pigment.push(rgb.r, rgb.g, rgb.b, rnd() * 6.283)
    }
  }
  build() {
    if (!this.matrices.length) return new T.Group()
    const geo = flowerGeometry(this.fine)
    geo.setAttribute('bloom', new T.InstancedBufferAttribute(new Float32Array(this.pigment), 4))
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    mat.userData.flowers = true
    const obj = new T.InstancedMesh(geo, mat, this.matrices.length)
    this.matrices.forEach((m, i) => obj.setMatrixAt(i, m))
    obj.name = 'Flower bed'
    obj.castShadow = this.fine
    obj.receiveShadow = true
    return obj
  }
}

export function flowerMaterial(mesh: T.Mesh, mat: T.MeshLambertMaterial, kit: Materials) {
  const bind = (m: T.Material, depth: boolean) => {
    m.customProgramCacheKey = () => (depth ? 'flower-z' : 'flower')
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, kit.uniforms)
      shader.vertexShader =
        `
       attribute vec4 bloom;
       attribute float pigment;
       attribute vec3 floret;
       varying vec3 vFloret;
       uniform vec2 ngGust;
       uniform float ngClock;
     ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       vFloret=floret;
       if (floret.z>0. || position.y>.905){
         vec3 node=vec3(-.0616,1.,.071);
         float maturity=.5+.5*sin(bloom.w*1.41);
         vec3 delta=(position-node)*(.452+.28*maturity);
         // Closed flowers rise around the centre. The tips of the more
         // mature blooms open and curl back. Keep the anthers in place.
         if(floret.z>.5) {
           delta.y+=(.059-.092*maturity)*floret.y*floret.y;
           delta.xz*=.77+.28*maturity;
         }
         transformed=node+delta;
       }
       vec2 field=ngGust*inversesqrt(1.+.081*dot(ngGust,ngGust));
       float phase=ngClock*2.42+dot(instanceMatrix[3].xz,vec2(.73,.88))+bloom.w*.63;
       float amplitude=.035+.016*cos(phase)+.013*sin(1.404*phase);
       mat3 basis=mat3(instanceMatrix);
       vec3 drift=vec3(field.x,0.,field.y)*amplitude;
       transformed+=transformed.y*transformed.y*(drift*basis)/max(length(basis[0]),.001);
       transformed.y-=dot(drift,drift)*.58*position.y;
     `,
        )
      if (!depth) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <color_vertex>',
          `
         #include <color_vertex>
         vColor.rgb*=mix(vec3(1.),bloom.rgb,pigment);
       `,
        )
        shader.fragmentShader =
          'uniform float ngDay; uniform vec3 ngSun; varying vec3 vFloret;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
         float s=vFloret.x, v=vFloret.y;
         float side=abs(s);
         float fade=1.-smoothstep(.062,.36,fwidth(s));
         float midline=1.-smoothstep(.012,.065,side);
         float ribs=sin((v-.38*side+.081*side*side)*47.);
         float vein=smoothstep(.854,.971,ribs);
         float thread=cos(s*32.+v*3.47);
         if(vFloret.z<-.5){
           outgoingLight*=.79+.15*ribs*s+.08*thread*fade;
           outgoingLight+=vec3(.279,.36,.069)*ngDay*(.43*midline+.141*vein*(1.-side))*fade;
         }else if(vFloret.z>.5){
           vec3 sunlight=mat3(viewMatrix)*ngSun;
           float back=max(0.,-dot(sunlight,normal));
           float veins=sin(37.*s+6.*s*v+.67*thread);
           outgoingLight*=1.+.089*veins*fade+.087*midline;
           outgoingLight+=diffuseColor.rgb*ngDay*back*vec3(.69,.46,.39)*(.45+.73*v);
           outgoingLight+=vec3(.69,.191,.014)*ngDay*.134*(1.-smoothstep(0.,.39,v));
         }
         outgoingLight+=diffuseColor.rgb*(.045+.117*ngDay);
         #include <opaque_fragment>
       `,
          )
      }
    }
  }
  bind(mat, false)
  if (mesh.castShadow) {
    const depth = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.RGBADepthPacking })
    bind(depth, true)
    mesh.customDepthMaterial = depth
  }
}
