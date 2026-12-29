import * as T from 'three'
import { projector } from '../../course/beam'
import { clamp, point, type Part, type Point } from '../../course/model'
import { objectTints } from '../../course/objects'
import { tint, v3 } from '../art'

export type Source = {
  start: Point
  target: Point
  radius: number
  power: number
  color: T.Color
  spot: boolean
  emitter?: 'lantern' | 'fire' | 'neon'
}

export function source(p: Part, detailed = false): Source | undefined {
  // Use the sign's painted tube colour at the centre of its lettering.
  if (detailed && p.kind === 'decor' && p.decor === 'neonSign') {
    const h = p.height ?? 3.05
    const centre = point(p.x, p.y + h * 0.598, p.z)
    return {
      start: centre,
      target: centre,
      emitter: 'neon',
      spot: false,
      radius: clamp(h * 1.72, 0.42, 8.2),
      power: 1.55,
      color: tint(p.color ?? objectTints.neonSign!),
    }
  }
  if (
    detailed &&
    p.kind === 'decor' &&
    (p.decor === 'lantern' || p.decor === 'gardenLight' || p.decor === 'fire')
  ) {
    const fire = p.decor === 'fire'
    const h = p.height ?? 2
    const centre = point(p.x, p.y + h * (fire ? 0.426 : p.decor === 'gardenLight' ? 0.698 : 0.733), p.z)
    return {
      start: centre,
      target: centre,
      emitter: fire ? 'fire' : 'lantern',
      spot: false,
      radius: clamp(h * (fire ? 3.72 : p.decor === 'lantern' ? 3.57 : 2.86), 0.32, 7.53),
      power: fire ? 1.09 : 0.94,
      color: tint(fire ? '#ff8c43' : '#ffb35a'),
    }
  }
  if (p.kind === 'decor' && p.decor === 'spotlight') {
    const { head, target, settings } = projector(p)
    const power = settings.intensity
    if (!power) return
    return {
      start: head,
      target,
      power,
      radius: settings.radius,
      color: tint(p.color ?? objectTints.spotlight!),
      spot: true,
    }
  }
  if (p.kind === 'cave' || (p.kind === 'decor' && p.decor === 'geode')) {
    const cave = p.kind === 'cave',
      h = p.height ?? 1
    const radius = cave ? Math.max(h * 1.14, (p.width ?? 1) * 0.86) : h * 1.96
    const origin = point(p.x, p.y + h * (cave ? 0.467 : 0.42), p.z)
    return {
      start: origin,
      target: origin,
      power: cave ? 0.97 : 1.415,
      radius,
      color: tint(cave ? '#50d5ff' : (p.color ?? '#6ebfff')),
      spot: false,
    }
  }
}

/** Forward light lists in world space. A local lookup replaces a pass per
 * lamp and continues to work above and below a bridge. With extreme overlap,
 * keep the eight strongest local contributions. No atlas on unlit courses. */
const size = 64,
  columns = 256,
  rows = 3,
  limit = 8
export const tileIndex = (x: number, z: number) => columns * rows + (z * size + x) * 2
interface Atlas {
  ngBeamAtlas: { value: T.DataTexture }
  ngBeamGrid: { value: T.Vector4 }
}
export function lightPlan(parts: Part[], live?: Atlas, detailed = false) {
  const sources: Source[] = []
  for (const p of parts) {
    const row = source(p, detailed)
    if (row) sources.push(row)
  }
  if (!sources.length) return
  // The format limits the entire course to 240 parts.
  if (sources.length >= columns) throw new RangeError('lamp capacity')
  const min = new T.Vector2(Infinity, Infinity),
    max = new T.Vector2(-Infinity, -Infinity)
  function extent({ start: a, target: b, radius: r }: Source) {
    const pad = r * 1.51 + 0.067
    return [
      Math.min(a.x, b.x) - pad,
      Math.min(a.z, b.z) - pad,
      Math.max(a.x, b.x) + pad,
      Math.max(a.z, b.z) + pad,
    ] as const
  }
  for (const item of sources) {
    const [x, z, u, v] = extent(item)
    min.min(new T.Vector2(x, z))
    max.max(new T.Vector2(u, v))
  }
  const delta = max.sub(min).divideScalar(size)
  const data = live
    ? (live.ngBeamAtlas.value.image.data as Float32Array).fill(0)
    : new Float32Array(columns * rows * 4 + size * size * limit)
  const rank = new Float32Array(size * size * limit)
  const left = (x: number) => clamp(Math.floor((x - min.x) / delta.x), 0, size - 1)
  const top = (z: number) => clamp(Math.floor((z - min.y) / delta.y), 0, size - 1)
  for (const [index, lamp] of sources.entries()) {
    const { start, target, radius, power, color, spot } = lamp
    const [x, z, u, v] = extent(lamp)
    data.set([start.x, start.y, start.z, radius], index * 4)
    const length = v3(target).distanceTo(v3(start))
    const axis = v3(target).sub(v3(start)).normalize()
    data.set([axis.x, axis.y, axis.z, length], (columns + index) * 4)
    data.set(
      [
        color.r * power,
        color.g * power,
        color.b * power,
        spot ? 1 : lamp.emitter === 'neon' ? -3 : lamp.emitter === 'fire' ? -2 : lamp.emitter ? -1 : 0,
      ],
      (2 * columns + index) * 4,
    )
    const east = left(u),
      south = top(v)
    for (let j = top(z); j <= south; j++)
      for (let i = left(x); i <= east; i++) {
        const dx = min.x + (i + 0.5) * delta.x - target.x,
          dz = min.y + (j + 0.5) * delta.y - target.z
        const value = power / (1 + (dx * dx + dz * dz) / (radius * radius))
        const q = tileIndex(i, j) * 4,
          offset = (j * size + i) * limit
        let k = limit - 1
        if (rank[offset + k] >= value) continue
        while (k && rank[offset + k - 1] < value) {
          data[q + k] = data[q + k - 1]
          rank[offset + k] = rank[offset + k - 1]
          k--
        }
        rank[offset + k] = value
        data[q + k] = index + 1
      }
  }
  if (live) {
    live.ngBeamGrid.value.set(min.x, min.y, 1 / delta.x, 1 / delta.y)
    live.ngBeamAtlas.value.needsUpdate = true
    return live
  }
  const texture = new T.DataTexture(data, columns, data.length / columns / 4, T.RGBAFormat, T.FloatType)
  texture.needsUpdate = true
  texture.name = 'Course lamps'
  return {
    ngBeamAtlas: { value: texture },
    ngBeamGrid: { value: new T.Vector4(min.x, min.y, 1 / delta.x, 1 / delta.y) },
  }
}

/** Soft cone with a round cross section at the selected point. The target
 * disk is perpendicular to the beam. A radial emitter uses the same lookup
 * with no cone projection. Both honour the current global lighting level. */
export const lamps = `
uniform highp sampler2D ngBeamAtlas;
uniform vec4 ngBeamGrid;
vec3 ngPractical(vec3 here,vec3 norm,vec3 pigment){
  ivec2 tile=ivec2(floor((here.xz-ngBeamGrid.xy)*ngBeamGrid.zw));
  if(any(lessThan(tile,ivec2(0)))||any(greaterThanEqual(tile,ivec2(64))))return vec3(0.);
  int k=(tile.y*64+tile.x)*2;
  vec3 lit=vec3(0.);
  vec3 ray=reflect(normalize(here-cameraPosition),norm);
  vec4 ids=vec4(0.);
  for(int n=0;n<8;n++){
    if(n%4==0) ids=texelFetch(ngBeamAtlas,ivec2(k%256+n/4,k/256+3),0);
    int id=int(ids[n%4])-1;
    if(id<0)break;
    vec4 origin=texelFetch(ngBeamAtlas,ivec2(id,0),0);
    vec4 axis=texelFetch(ngBeamAtlas,ivec2(id,1),0);
    vec4 power=texelFetch(ngBeamAtlas,ivec2(id,2),0);
    vec3 path=here-origin.xyz;
    float len=length(path), radius=origin.w, energy=0.;
    if(power.w<-.5){
      // A finite source scatters off the nearest rail or vertical rise.
      // Soften the centre and mask the metal or stone base. Range is
      // measured in 3D so a hanging light cannot paint an entire bridge.
      float r=len/radius;
      if(r>=1.)continue;
      vec3 toward=-path/max(.0001,len);
      float falloff=(1.-smoothstep(.41,1.,r))/(.19+23.*r*r);
      float diffuse=max(0.,dot(norm,toward));
      float glare=pow(max(0.,dot(toward,ray)),38.);
      float spark=power.w< -2.5?1.-smoothstep(.21,.89,ngDay):power.w<-1.5?1.:smoothstep(.0,.661,.837-ngDay);
      float visibility=1.-.86*smoothstep(.787,.991,abs(toward.y));
      float orient=diffuse*.859+.141;
      lit+=power.rgb*spark*visibility*falloff*(orient*(pigment*.981+.064)+glare*.179);
      continue;
    }
    if(power.w>.5){
      float along=dot(axis.xyz,path);
      float side=length(path-axis.xyz*along);
      float spot=.014+radius*clamp(along/max(.05,axis.w),.0,1.08);
      float falloff=smoothstep(.04,.31,along)*(1.-smoothstep(.0,.713*radius,along-axis.w));
      energy=falloff*(1.-smoothstep(.13,1.,side/spot))*max(.419,1.23-.53*side/spot);
    }else{
      energy=1.-smoothstep(.0,radius,len);
    }
    vec3 toward=-path/max(.0001,len);
    float diffuse=max(0.,dot(norm,toward));
    float spec=pow(max(0.,dot(toward,ray)),21.);
    lit+=power.rgb*energy*((.149+.851*diffuse)*(.091+pigment*1.62)+spec*.24);
  }
  return min(lit,vec3(2.6))*ngLights*(.39+1.12*(1.-ngDay));
}
`
