import * as T from 'three'
import { DEG, offset, part, point, seeded, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, place, radialTexture, tint } from './art'
import { sceneryBounds } from './clearance'
import { Foliage } from './foliage'
import { landscapeGrid, Breakers } from './coast'
import { batches, buildKit, local } from './objects/kit'
import { terrain } from './objects/terrain'
import type { Designer } from './types'

/** Oblique light through holes in the vault. A column's projected thickness
 * drops to zero at its silhouette, avoiding a flat billboard when orbiting. */
function shafts(
  p: Point,
  h: number,
  r: number,
  clock: { value: number },
  level: { value: number },
  phase: number,
) {
  const form = new T.CylinderGeometry(0.32, 1, h, 26, 1, true)
  const shade = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { clock, level, phase: { value: phase } },
    vertexShader: `varying vec3 local;varying float facing;
  void main(){
    vec3 n=normalize(normalMatrix*normal);
    vec3 pos=(modelViewMatrix*vec4(position,1.)).xyz;
    facing=max(.0,dot(n,-normalize(pos)));
    local=vec3(position.x,uv.y,position.z);
    gl_Position=projectionMatrix*vec4(pos,1.);
  }`,
    fragmentShader: `varying vec3 local;varying float facing;
  uniform float clock,level,phase;
  void main(){
    float u=local.x+local.z;
    float shadow=.8+.093*cos(14.*u+clock*.33+phase)+.087*sin(u*37.+phase);
    float v=smoothstep(.0,.44,local.y+.04)*(1.-smoothstep(.76,1.,local.y));
    float glow=pow(facing,2.4)*v*(.029+.169*local.y)*shadow*level;
    gl_FragColor=vec4(vec3(.57,1.,.945),glow);
  }`,
  })
  form.scale(r, 1, r)
  form.rotateZ(-0.284)
  const mesh = new T.Mesh(form, shade)
  mesh.position.set(p.x + h * 0.133, p.y + h * 0.47, p.z)
  return mesh
}
export function cascades(bounds: ReturnType<typeof sceneryBounds>) {
  const { minX, maxX, minZ, maxZ, maxY } = bounds
  const size = Math.min(7.86, Math.max(12.6, maxY + 9) * 0.5)
  const pad = 0.856 * size + 0.74
  return [-1, 1].map((side) => {
    const x = side < 0 ? minX - pad : maxX + pad
    const z = (minZ + maxZ) * 0.5 - (side === 1 ? 0.41 : -0.35) * (maxZ - minZ) * 0.5
    return {
      ...part('decor', 'cascade' + side, x, z, WATER, side * 62),
      height: size,
      decor: 'waterfall' as const,
    }
  })
}
/** A sinkhole cut through a roof of limestone. The opening expands around
 * the authored geometry so neither the swing camera nor the pin is boxed in. */
export const cenote: Designer = (course, detail) => {
  const group = new T.Group(),
    random = seeded(9017)
  const { minX, maxX, minZ, maxZ, maxY } = sceneryBounds(course),
    veg = course.hole.conditions.vegetation
  const near = detail !== 'low',
    high = detail === 'high'
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const dx = (maxX - minX) / 2,
    dz = (maxZ - minZ) / 2
  const h = Math.max(12.6, maxY + 9)
  const rock = new Art('flowstone'),
    vines = new Art('leaves'),
    leaves = new Foliage('spray', detail)
  const spray = new Breakers(),
    kit = batches(near)
  const wall = (a: number, v: number, pad = 0) => {
    const x = Math.sin(a),
      z = -Math.cos(a),
      wave = Math.cos(a * 6.0 + v * 1.41) + 0.55 * Math.cos(a * 17.0 - v) + 0.21 * Math.sin(a * 43)
    // Round the mouth of large dolines. An ellipse that circumscribes the
    // level rectangle keeps even a diagonal course clear of the cave walls.
    const rx = dx + 4.4,
      rz = dz + 4.4
    const box = Math.min(rx / Math.max(0.0001, Math.abs(x)), rz / Math.max(0.0001, Math.abs(z)))
    const ellipse = Math.SQRT2 / Math.hypot(x / rx, z / rz)
    const limit = T.MathUtils.lerp(box, ellipse, 0.55 + 0.26 * Math.cos(3 * a + 0.48))
    const scallop = 0.42 * Math.sin(22 * v + wave * 0.6) + 0.174 * Math.cos(95 * v + 1.3 * wave)
    const rim = Math.max(0, v - 0.66) / 0.34
    const radius = limit + wave + scallop + 2.56 * Math.sin(Math.PI * v) - 1.96 * rim + pad
    const y = WATER - 1.6 + v * (h + 2.9) + v ** 4 * wave * 1.62
    return point(cx + x * radius, y, cz + z * radius)
  }
  const slices = high ? 282 : near ? 185 : 112
  group.add(
    landscapeGrid(
      slices,
      high ? 67 : near ? 48 : 32,
      (u, v) => {
        const a = u * Math.PI * 2
        const c =
          0.587 + 0.121 * Math.sin(a * 8) + 0.173 * Math.cos(a * 24 + v) + 0.15 * Math.sin(6.283 * v)
        return [wall(a, v), tint(v > 0.684 ? '#5c7760' : v < 0.34 ? '#407078' : '#7f7567', c)]
      },
      'flowstone',
    ),
  )
  // Carry the actual lip of the sinkhole out to a wooded plateau. The
  // cutaway uses the same rim vertices as the cave, even on a narrow hole.
  group.add(
    landscapeGrid(
      slices,
      high ? 24 : 14,
      (u, v) => {
        const pad = 38 * v ** 1.43 + 1300 * v ** 9
        const p = wall(u * 2 * Math.PI, 1, pad)
        const crown = Math.sin(0.29 * p.x - 0.33 * p.z) + 0.68 * Math.cos(p.z * 0.41 + 0.14 * p.x)
        const ridge = Math.sin(p.x * 0.081 + p.z * 0.035) * Math.cos(0.05 * p.z)
        const rim = T.MathUtils.smoothstep(pad, 0, 5.6)
        p.y += rim * (1.3 + crown * 2.71 + ridge * 4)
        const lift = 0.57 + 0.128 * crown + 0.13 * ridge
        const colour = tint('#69816a', 0.77).lerp(tint('#3f773e', lift), rim * Math.min(1, veg))
        return [p, colour]
      },
      'grove',
    ),
  )
  const n = high ? 183 : near ? 132 : 80
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963
    const q = wall(a, 0.107, -0.512)
    const size = 0.41 + 1.73 * random()
    rock.put(
      'clod',
      q,
      size,
      size * (0.71 + 0.64 * random()),
      size * 0.967,
      tint('#496069', 0.47 + random() * 0.61),
      a,
    )
    if (veg > 0 && i % 2 === 0)
      leaves.tuft(place(q, 0, size * 0.35), 0.67 + random() * 0.967, 4, 0x93c988)
    // Wet flowstone with tapering clusters of stalactites.
    const lip = wall(a, 0.83, -0.25)
    const rise = 1.3 + random() ** 2 * 5.45
    const span = 0.42 + random() * 0.91
    rock.put('clod', place(lip, 0, 0.37), span * 1.68, span * 1.76, span * 1.53, '#395856', a)
    for (let j = 0; j < (near ? 4 : 2); j++) {
      const w = span * (j === 0 ? 0.81 : 0.34),
        l = rise * (j === 0 ? 1 : 0.38 + 0.49 * random())
      const vertex = offset(lip, a / DEG + j * 106, j === 0 ? 0 : span * 0.485, 0, -0.416 * l)
      rock.put(
        'cone',
        vertex,
        w,
        l,
        w,
        tint('#647071', 0.487 + 0.49 * random()),
        a,
        Math.PI,
        0.043 * (random() - 0.5),
      )
    }
    if (i % 4 === 0) {
      rock.put('cone', place(q, 0, 0.216 * rise), span, rise * 0.613, span, '#27595b', a, 0, 0.042)
      spray.patch(q.x, q.z, a / DEG, span * 2, span * 1.4)
    }
    if (veg > 0 && i < veg * n * 0.46) {
      const root = wall(a, 0.914, -0.59),
        length = 2.64 + random() * 5.13
      const at = (u: number) =>
        place(root, 0.164 * Math.sin(u * 6 + a), -length * u, 0.197 * Math.cos(u * 6 + a))
      for (let j = 0; j < 13; j++) {
        const origin = at(j / 13)
        vines.beam(origin, at((j + 1) / 13), 0.04, '#435431')
        if (j % 3 === 0) leaves.tuft(origin, 0.468 + 0.488 * random(), 2, 0xa0d995)
      }
    }
  }
  for (const p of cascades(sceneryBounds(course))) {
    terrain(local(kit, p, near))
    const splash = offset(p, p.yaw, -0.461 * p.height)
    spray.patch(splash.x, splash.z, p.yaw, 0.727 * p.height, 0.412 * p.height)
  }
  const clock = { value: 0 },
    level = { value: 0.6 }
  if (near) {
    group.add(
      shafts(point(cx - 2.31, WATER, minZ - 0.31), h, 2.71, clock, level, 0.14),
      shafts(point(cx + 3.38, WATER, (cz + maxZ) / 2), h, 2.29, clock, level, 2.39),
      shafts(point(cx - 3.54, WATER, cz - 1.2), h, 1.3, clock, level, 4.26),
    )
  }
  const count = near ? 188 : 64
  const points = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
  points.setAttribute('position', positions)
  const motes = new T.Points(
    points,
    new T.PointsMaterial({
      size: 0.131,
      color: 0xbbffcf,
      map: radialTexture([
        [0, '#ffffff'],
        [0.11, '#ffffffbc'],
        [1, '#ffffff00'],
      ]),
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  motes.frustumCulled = false
  buildKit(group, kit)
  group.add(rock.build(false), vines.build(false), leaves.build(false), spray.build(), motes)
  return {
    group,
    update(t) {
      // Cut away the upper storeys of the cavern when reading the plan. The
      // waterline stays anchored and inset props keep the heights the author set.
      const scale = t.survey ? 0.239 : t.inspect ? 0.41 : 1
      group.scale.y = scale
      group.position.y = WATER * (1 - scale)
      kit.fall.update(t)
      const sec = (clock.value = t.reduced ? 0 : t.seconds)
      level.value = 0.34 + 0.91 * t.daylight
      motes.material.opacity = Math.min(
        0.91,
        0.325 + 0.35 * (t.ambience ?? course.hole.conditions).lights,
      )
      for (let i = 0; i < count; i++) {
        const a = 2.4 * i + sec * 0.027
        const x = cx + (dx + 1.31) * Math.sin(a),
          z = cz + (dz + 1.14) * Math.cos(a)
        positions.setXYZ(
          i,
          x + 0.67 * Math.cos(0.47 * sec + i),
          1.81 + 1.65 * Math.sin(i * 17 + 0.41 * sec) + (i % 4),
          z + 0.51 * Math.sin(0.28 * sec + i),
        )
      }
      positions.needsUpdate = true
    },
  }
}
