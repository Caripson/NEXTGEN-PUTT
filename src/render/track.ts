import * as T from 'three'
import {
  CUP,
  CUP_DEPTH,
  DECK,
  WATER,
  floorAt,
  normalize,
  planeY,
  patchCorners,
  phaseAt,
  type Course,
  type Wall,
} from '../course/geometry'
import {
  DEG,
  blend,
  direction,
  distance,
  offset,
  point,
  seeded,
  type Part,
  type Point,
  type Surface,
  type Trim,
} from '../course/model'
import { DT } from '../simulation/world'
import { Art, place, texture, tint, v3, type Paint } from './art'
import { decor, tidalPalm } from './props'
import type { Detail, SceneTime } from './types'
const palette: Record<Surface, string> = {
  felt: '#3fa265',
  sand: '#eecc86',
  stone: '#b5b4aa',
  wood: '#bb744a',
  rough: '#749243',
}
const trims: Record<Trim, string> = {
  wood: '#a9532f',
  brass: '#e39d3f',
  stone: '#a49284',
  rubber: '#255971',
}
const noiseTexture = () => {
  const rand = seeded(2819)
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < data.length; i++) data[i] = rand() * 256
  const map = new T.DataTexture(data, 256, 256, T.RGBAFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
function turf(c: Course) {
  const pos: number[] = [],
    colors: number[] = [],
    types: number[] = []
  const colorByType = (p: Part, mat: Surface) =>
    tint(p.color ?? (mat === 'felt' ? c.hole.conditions.turf : palette[mat]))
  const push = (p: Point, color: T.Color, mat: Surface | 'water', lift = 0) => {
    pos.push(p.x, p.y + lift, p.z)
    colors.push(color.r, color.g, color.b)
    types.push({ felt: 0, wood: 1, stone: 2, sand: 3, rough: 4, water: 5 }[mat])
  }
  for (const f of c.faces) {
    const color = colorByType(f.owner, f.roof ? 'stone' : f.surface)
    for (const p of [f.a, f.b, f.c]) push(p, color, f.surface)
  }
  for (const patch of c.hole.parts)
    if (patch.kind === 'water' || patch.kind === 'sand') {
      const corners = patchCorners(patch)
      for (const i of [0, 1, 2, 2, 3, 0])
        push(corners[i], tint(patch.kind === 'water' ? '#208aa0' : '#ecc374'), patch.kind, 0.003)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('terrain', new T.Float32BufferAttribute(types, 1))
  geo.computeVertexNormals()
  const noise = noiseTexture()
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const cup = c.hole.parts.find((p) => p.kind === 'cup')
  // Render the actual empty mouth of the cup. Layers above and below it remain intact.
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.ngCup = { value: cup ? v3(cup) : new T.Vector3(300, 0, 0) }
    shader.uniforms.ngNoise = { value: noise }
    shader.vertexShader =
      'attribute float terrain; varying vec3 ngPos; varying float ngTerrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ngPos=position;ngTerrain=terrain;
    `,
      )
    shader.fragmentShader =
      'varying vec3 ngPos; varying float ngTerrain; uniform vec3 ngCup;uniform sampler2D ngNoise;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=ngPos.xz;
      float r=distance(p,ngCup.xz);
      if(r<${CUP} && abs(ngPos.y-ngCup.y)<0.047)discard;
      vec4 grain=texture2D(ngNoise,p*.91);
      vec4 fiber=texture2D(ngNoise,p*2.7);
      float patchTone=texture2D(ngNoise,p*.028).g;
      float value=1.+.39*(grain.r-.5)+.46*(fiber.b-.5)+.065*(patchTone-.5);
      if(ngTerrain<.5){
        float mow=smoothstep(-.14,.14,sin(p.y*2.42+.85*p.x+.003*grain.b));
        value*=mix(.952,1.04,mow);
        value+=.092*(texture2D(ngNoise,vec2(p.x*3.,p.y*.28)).a-.5);
      }else if(ngTerrain<1.5){
        float board=floor(p.y*4.8+.28);
        float edge=fract(p.y*4.8+.28);
        float seam=min(edge,1.-edge);
        float b=texture2D(ngNoise,vec2(board/256.,.6)).x;
        vec2 uv=vec2(p.x*.064,p.y*.78+.01*sin(p.x*3.+b*4.)+b);
        float grain0=texture2D(ngNoise,uv*vec2(.21,1.)).g;
        float grain1=texture2D(ngNoise,uv*vec2(.46,2.)).r;
        value*=.59+.42*b+.4*(grain0-.5)+.23*(grain1-.5)+.28*patchTone;
        value*=.22+.78*smoothstep(.003,.019,seam)+.31*smoothstep(.014,.028,seam)*(1.-smoothstep(.028,.04,seam));
        diffuseColor.rgb+=vec3(.04,.023,.011)*b;
      }else if(ngTerrain<2.5){
        value*=.84+.32*texture2D(ngNoise,p*.055).a;
      }else if(ngTerrain>4.5){
        value+=.21*sin(p.y*28.+p.x*6.+8.*patchTone);
      }else value+=.29*(grain.g-.5);
      diffuseColor.rgb*=max(.25,value);
      if(abs(ngPos.y-ngCup.y)<.047)diffuseColor.rgb*=.72+.28*smoothstep(.16,.29,r);
    `,
      )
  }
  mat.addEventListener('dispose', () => noise.dispose())
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}
function edging(art: Art, w: Wall, high: boolean, rand: () => number) {
  if (w.owner.kind === 'gate' && w.a.y > w.owner.y) return
  const { a, b, radius: r, height: h, trim } = w
  const width = 2 * r
  const center = blend(a, b, 0.5)
  const l = Math.hypot(w.vx, b.y - a.y, w.vz)
  const yaw = direction(a, b),
    az = yaw * DEG
  const ax = Math.atan2(b.y - a.y, distance(a, b))
  const color = trims[trim]
  const beam = (
    y: number,
    wide: number,
    depth: number,
    paint: Paint,
    len = l + 0.007,
    at = center,
    side = 0,
  ) => {
    art.put('box', offset(at, yaw, 0, side, y), wide, depth, len, paint, az, ax)
  }
  if (l < 1e-4) return
  const tall = h > 0.38
  beam(h * 0.49, width, h * 0.98, tint(color, 0.94 + rand() * 0.1))
  beam(0.04, width * 1.013, 0.028, tint(color, 0.44))
  beam(h - 0.013, width * 1.04, 0.024, tint(color, trim === 'brass' ? 1.68 : 1.48))
  beam(h - 0.045, width * 1.025, 0.011, trim === 'wood' ? '#edb573' : '#f3d09a')
  if (tall && w.owner.kind === 'tunnel') beam(h * 0.54, width * 1.08, 0.18, '#724837')
  if (high && !tall && l > 0.56) {
    const n = Math.max(1, Math.round(l / 1.82))
    for (let i = 0; i <= n; i++) {
      const anchor = blend(a, b, 0.046 / l + ((1 - 0.092 / l) * i) / n)
      beam(h * 0.5, width * 1.065, h * 1.03, i === 0 || i === n ? '#673e32' : '#86552d', 0.051, anchor)
      beam(h + 0.004, width * 1.04, 0.01, '#dc9c53', 0.034, anchor)
      art.put('round', place(anchor, 0, h + 0.012), 0.019, 0.009, 0.019, '#49362d')
    }
    if (trim === 'wood')
      for (let i = 0; i < 5; i++) {
        const side = (rand() - 0.5) * width * 0.9
        beam(
          h + 0.0004,
          0.001 + 0.004 * rand(),
          0.0012,
          tint(color, 1.02 + 0.86 * rand()),
          l * 0.86,
          center,
          side,
        )
      }
  }
  if (l > 0.55 || tall) {
    for (const p of [a, b]) art.put('rod', place(p, 0, h * 0.5), width, h, width, color)
  }
}
/** Draw only boundary fascias. Interior mesh edges never become bumpers. */
function platform(c: Course, art: Art, detail: Detail) {
  const rnd = seeded(32498)
  const deck = c.hole.conditions.place === 'krabi' || c.hole.conditions.place === 'stockholm'
  const edges = new Map<string, [Point, Point]>()
  const key = (a: Point) => [a.x, a.y, a.z].map((v) => Math.round(v * 10000)).join(',')
  for (const f of c.faces) {
    for (const [a, b] of [
      [f.a, f.b],
      [f.b, f.c],
      [f.c, f.a],
    ]) {
      const k = [key(a), key(b)].sort().join('/')
      if (edges.has(k)) edges.delete(k)
      else edges.set(k, [a, b])
    }
  }
  for (const [a, b] of edges.values()) {
    const down = (p: Point, n: number) => place(p, 0, -n)
    art.quad(
      a,
      b,
      down(b, DECK),
      down(a, DECK),
      deck ? '#a9613b' : '#b4a58c',
      deck ? '#442e2f' : '#69606a',
    )
    art.quad(down(a, 0.029), down(b, 0.029), down(b, 0.039), down(a, 0.039), '#dda965')
    art.quad(down(a, 0.112), down(b, 0.112), down(b, 0.127), down(a, 0.127), '#463237')
  }
  // Painted stripes follow the exact faceted deck, including the last ramp lip.
  for (const { owner, sections } of c.strips) {
    if (owner.kind !== 'ramp' && owner.kind !== 'landing') continue
    const at = (u: number, v: number) => {
      const x = u * (sections.length - 1)
      const i = Math.min(sections.length - 2, Math.floor(x))
      const cross = (n: number) => blend(sections[n].left, sections[n].right, v)
      return place(blend(cross(i), cross(i + 1), x - i), 0, 0.0036)
    }
    if (owner.kind === 'ramp') {
      for (const mid of [0.51, 0.76]) {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            const edge = (t: number, d: number) =>
              at(mid - 0.131 * t + d, 0.5 + side * (0.04 + t * 0.241))
            const a = j / 4,
              b = (j + 1) / 4
            art.quad(edge(a, 0), edge(b, 0), edge(b, 0.059), edge(a, 0.059), '#ddbc68', '#fff3b6')
          }
        }
      }
      art.quad(at(0.974, 0.04), at(1, 0.04), at(1, 0.96), at(0.974, 0.96), '#e6b467')
    } else {
      // A landing below an exposed terrace also marks the direction of the drop.
      for (let d = 0.16; d < 7; d += 0.12) {
        const edge = offset(owner, owner.yaw, -d)
        const floor = floorAt(c, edge.x, edge.z)
        if (!floor) continue
        const height = planeY(floor, edge.x, edge.z)
        if (
          floor.owner.kind === 'straight' &&
          height > owner.y + 0.38 &&
          !floor.dx &&
          !floor.dz &&
          !floor.roof
        ) {
          edge.y = height + 0.003
          const paint = (x: number, z: number) => offset(edge, owner.yaw, -z, x)
          for (const k of [0.31, 0.59])
            for (const side of [-1, 1]) {
              const a = paint(0.028 * side, k),
                b = paint(0.32 * side, k + 0.136)
              const c1 = paint(0.32 * side, k + 0.22),
                e = paint(0.028 * side, k + 0.084)
              const visible = [a, b, c1, e].every(
                (p) => floorAt(c, p.x, p.z)?.owner.id === floor.owner.id,
              )
              if (visible) art.quad(a, b, c1, e, '#89e8da', '#60b5b4')
            }
        }
        break
      }
      const width = owner.width!,
        length = owner.length!
      const du = Math.min(0.04, 0.057 / length),
        dv = Math.min(0.04, 0.057 / width)
      for (const sign of [-1, 1]) {
        const v = sign > 0 ? 0.07 : 0.93
        const stripe = (u: number, r: number) => at(u, v + r * sign)
        const span = Math.min(0.17, 0.56 / width)
        const high = Math.min(0.24, 0.56 / length)
        art.quad(
          stripe(0.035, 0),
          stripe(0.035 + du, 0),
          stripe(0.035 + du, span),
          stripe(0.035, span),
          '#f8e6ab',
        )
        art.quad(
          stripe(0.035 + du, 0),
          stripe(high, 0),
          stripe(high, dv),
          stripe(0.035 + du, dv),
          '#ffdf95',
        )
      }
    }
  }
  if (!deck) return
  for (const { sections, owner } of c.strips) {
    const length = owner.length ?? 3
    if (length < 0.7 || owner.kind === 'ramp') continue
    for (const side of ['left', 'right'] as const) {
      const sign = side === 'right' ? 1 : -1
      const samples = Math.ceil(length / 0.215)
      const interpolate = (q: number) => {
        const i = Math.min(sections.length - 2, Math.floor(q))
        const f = q - i
        const a = sections[i],
          b = sections[i + 1]
        return { p: blend(a[side], b[side], f), yaw: a.yaw + (b.yaw - a.yaw) * f }
      }
      for (let j = 0; j < samples; j++) {
        const { p, yaw } = interpolate(((j + 0.5) / samples) * (sections.length - 1))
        const d = distance(
          interpolate((j / samples) * (sections.length - 1)).p,
          interpolate(((j + 1) / samples) * (sections.length - 1)).p,
        )
        art.put(
          'box',
          offset(p, yaw, 0, sign * 0.109, -0.067),
          0.36,
          0.097,
          d * 0.974,
          tint('#ae693d', 0.59 + 0.69 * rnd()),
          yaw * DEG,
        )
        if (detail === 'high')
          art.put('rod', offset(p, yaw, 0, sign * 0.242, -0.017), 0.014, 0.003, 0.014, '#382c2e')
        if (j % 11 === 0 && d > 0.08) {
          const h = p.y - WATER
          art.put('rod', offset(p, yaw, 0, sign * 0.17, -h / 2 - 0.022), 0.18, h, 0.18, '#5b3730')
          art.put('rod', offset(p, yaw, 0, sign * 0.17, -0.18), 0.199, 0.045, 0.199, '#ad824e')
        }
      }
    }
  }
}
function mechanics(c: Course, art: Art, root: T.Group) {
  const arms: { base: T.Group; p: Part }[] = []
  for (const raw of c.hole.parts) {
    const p = normalize(raw)
    if (p.kind === 'gate') {
      const h = p.height!,
        width = p.width!
      art.put('box', place(p, 0, h + 0.046), width + 0.45, 0.15, 0.45, '#9b4434', p.yaw * DEG)
      art.put('box', place(p, 0, h + 0.153), width + 0.62, 0.074, 0.54, '#432f30', p.yaw * DEG)
      for (const sig of [-1, 1])
        art.put(
          'box',
          offset(p, p.yaw, 0, sig * (width / 2), h * 0.82),
          0.31,
          0.087,
          0.5,
          '#ffb35a',
          p.yaw * DEG,
        )
      if (!p.speed) continue
      const wheel = new Art()
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2
        const radial = (l: number, side: number) =>
          point(
            Math.sin(angle) * l + Math.cos(angle) * side,
            -Math.cos(angle) * l + Math.sin(angle) * side,
            0,
          )
        wheel.beam(point(), radial(h - 0.02, 0), 0.087, '#6b3328', 'box')
        wheel.quad(
          radial(0.16, -0.095),
          radial(0.16, 0.098),
          radial(h - 0.02, 0.102),
          radial(h - 0.02, -0.102),
          '#fff4d4',
        )
        wheel.quad(
          radial(h - 0.26, -0.1),
          radial(h - 0.26, 0.1),
          radial(h - 0.17, 0.1),
          radial(h - 0.17, -0.1),
          '#dd4b38',
        )
        for (let j = 0; j < 6; j++) {
          const r = h * (0.26 + j * 0.128)
          wheel.beam(radial(r, -0.12), radial(r, 0.12), 0.018, '#ad723e')
        }
      }
      wheel.put('orb', point(), 0.33, 0.33, 0.23, '#d79948')
      const base = wheel.build()
      base.position.copy(v3(place(p, 0, h)))
      base.rotation.order = 'YXZ'
      base.rotation.y = -p.yaw * DEG
      root.add(base)
      arms.push({ base, p })
    }
    if (p.kind === 'rotor') {
      const arm = new Art(),
        len = p.length!,
        h = p.height!
      arm.put('box', point(0, h / 2), 0.156, h, len, '#eb5743')
      arm.put('round', point(0, h / 2), 0.244, h * 1.3, 0.244, '#523c3e')
      for (const s of [-1, 1]) {
        arm.put('rod', point(0, h / 2, (s * len) / 2), 0.155, h, 0.155, '#e34539')
        arm.put('box', point(0, h / 2, s * (len / 2 - 0.12)), 0.162, h + 0.008, 0.12, '#fff5db')
      }
      const base = arm.build()
      base.position.copy(v3(p))
      root.add(base)
      arms.push({ base, p })
    }
  }
  return (time: SceneTime) => {
    for (const [index, { base, p }] of arms.entries()) {
      const phase = time.phases?.[index] ?? phaseAt(p, time.tick * DT)
      if (p.kind === 'gate') base.rotation.z = phase * DEG
      else base.rotation.y = -(p.yaw + phase) * DEG
    }
  }
}
function flag(c: Course, root: T.Group, holeNumber: number) {
  const hole = new T.Group()
  hole.position.copy(v3(c.cup))
  root.add(hole)
  const cup = new T.Mesh(
    new T.CylinderGeometry(CUP, CUP, CUP_DEPTH, 52, 1, true),
    new T.MeshBasicMaterial({ color: '#162335', side: T.BackSide }),
  )
  cup.position.y = -CUP_DEPTH / 2
  hole.add(cup)
  const ring = new T.Mesh(
    new T.RingGeometry(CUP - 0.003, CUP + 0.019, 64),
    new T.MeshStandardMaterial({ color: '#fff5da', roughness: 0.36 }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.003
  const base = new T.Mesh(
    new T.CircleGeometry(CUP, 48),
    new T.MeshBasicMaterial({ color: '#05131e', side: T.DoubleSide }),
  )
  base.rotation.x = -Math.PI / 2
  base.position.y = -CUP_DEPTH
  hole.add(ring, base)
  const pole = new Art()
  for (let j = 0; j < 9; j++) {
    const length = j === 0 ? CUP_DEPTH + 0.039 : 0.23
    const centre = 0.039 + 0.229 * j - length / 2
    pole.put('rod', point(0, centre), 0.025, length, 0.025, j % 2 ? '#fff9e0' : '#21313e')
  }
  pole.put('orb', point(0, 1.916), 0.081, 0.081, 0.081, '#ffcc6d')
  const assembly = pole.build()
  hole.add(assembly)
  const map = texture(384, 246, (ctx) => {
    ctx.fillStyle = '#ff3e37'
    ctx.fillRect(0, 0, 384, 246)
    ctx.fillStyle = '#ff9882'
    ctx.fillRect(12, 0, 6, 246)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'italic 900 166px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(holeNumber), 187, 136)
  })
  const cloth = new T.PlaneGeometry(0.76, 0.48, 18, 6)
  cloth.translate(0.384, 1.61, 0)
  const banner = new T.Mesh(cloth, new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  banner.castShadow = true
  assembly.add(banner)
  const attr = cloth.getAttribute('position')
  const rest = attr.array.slice()
  return (time: SceneTime, hidePole: boolean) => {
    assembly.visible = !hidePole
    const t = time.reduced ? 0 : time.seconds * (3 + time.wind.speed)
    const wind = time.wind
    banner.rotation.y = Math.atan2(-wind.z, wind.x)
    const lift = 0.105 / (1 + wind.speed)
    for (let i = 0; i < attr.count; i++) {
      const x = rest[i * 3],
        y = rest[i * 3 + 1]
      attr.setXYZ(
        i,
        x,
        y + (0.032 * Math.cos(t + 7 * x) - lift) * x,
        (0.082 * Math.sin(t - 11 * x + y) + 0.046 * Math.sin(t * 1.52 - 19 * x - 2 * y)) * x,
      )
    }
    attr.needsUpdate = true
  }
}
export function track(c: Course, detail: Detail, holeNumber: number) {
  const root = new T.Group(),
    art = new Art()
  const rand = seeded(353)
  for (const w of c.walls) edging(art, w, detail !== 'low', rand)
  platform(c, art, detail)
  for (const p of c.hole.parts) {
    if (p.kind !== 'decor' || p.decor !== 'lantern' || p.y <= WATER || floorAt(c, p.x, p.z, p.y + 0.02))
      continue
    const width = (p.height ?? 0.7) * 0.247
    const bottom = WATER - 0.1
    art.put('round', point(p.x, (bottom + p.y) / 2, p.z), width, p.y - bottom, width, '#513530')
  }
  const move = mechanics(c, art, root)
  const objects = decor(
    c.hole.parts.filter(
      (p) => p.kind === 'decor' && (c.hole.conditions.place !== 'krabi' || !tidalPalm(p)),
    ),
    detail !== 'low',
  )
  const drawFlag = c.hole.parts.some((p) => p.kind === 'cup') ? flag(c, root, holeNumber) : undefined
  if (c.hole.parts.some((p) => p.kind === 'tee'))
    for (const sign of [-1, 1]) {
      const p = offset(c.tee, c.tee.yaw, 0, sign * 0.53, 0.002)
      art.put('round', p, 0.077, 0.004, 0.077, '#dab979')
      art.put('round', place(p, 0, 0.003), 0.049, 0.004, 0.049, '#fff5d5')
    }
  root.add(turf(c), art.build(), objects.group)
  return {
    group: root,
    update(t: SceneTime, hidePole: boolean) {
      move(t)
      objects.update(t, c.hole.conditions.lights)
      drawFlag?.(t, hidePole)
    },
  }
}
