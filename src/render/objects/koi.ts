import * as T from 'three'

/** One indexed skin. The crest, pectorals, pelvic fins, two lobes of the
 * tail and both eyes all bend with the same travelling wave. */
export function koiGeometry(detail: boolean) {
  const positions: number[] = [],
    indices: number[] = [],
    region: number[] = []
  const vertex = (x: number, y: number, z: number, kind = 0) => {
    positions.push(x, y, z)
    region.push(kind)
    return region.length - 1
  }
  const n = detail ? 16 : 9
  // Each ring is z, half width, height above and below the lateral line.
  const profile = [
    [-0.427, 0.006, 0.003, 0.006],
    [-0.413, 0.033, 0.019, 0.016],
    [-0.382, 0.063, 0.045, 0.033],
    [-0.318, 0.089, 0.073, 0.064],
    [-0.24, 0.106, 0.102, 0.079],
    [-0.147, 0.117, 0.127, 0.087],
    [-0.042, 0.118, 0.139, 0.093],
    [0.05, 0.109, 0.126, 0.089],
    [0.148, 0.084, 0.093, 0.069],
    [0.239, 0.051, 0.056, 0.046],
    [0.312, 0.029, 0.035, 0.038],
    [0.363, 0.022, 0.037, 0.036],
    [0.386, 0.006, 0.022, 0.015],
  ]
  for (const [j, [z, x, hi, lo]] of profile.entries())
    for (let i = 0; i < n; ++i) {
      const a = (i * Math.PI * 2) / n,
        c = Math.cos(a)
      const k = vertex(x * Math.sin(a), c * (c > 0 ? hi : lo), z)
      if (!j) continue
      const l = k + (i === n - 1 ? 1 - n : 1)
      indices.push(k - n, k, l, l, l - n, k - n)
    }
  for (const s of [-1, 1]) {
    const k = vertex(0, 0, s < 0 ? profile[0][0] : profile.at(-1)![0])
    const o = s < 0 ? 0 : (profile.length - 1) * n
    for (let i = 0; i < n; i++)
      indices.push(k, o + (s < 0 ? i : (i + 1) % n), o + (s < 0 ? (i + 1) % n : i))
  }
  type Spot = [number, number, number]
  const fan = (base: Spot, edge: Spot[], kind: number) => {
    const a = vertex(...base, kind)
    let last = -1
    for (const p of edge) {
      const idx = vertex(...p, kind)
      if (last >= 0) indices.push(a, last, idx)
      last = idx
    }
  }
  for (const s of [-1, 1]) {
    fan(
      [s * 0.081, -0.024, -0.199],
      [
        [s * 0.114, -0.015, -0.186],
        [s * 0.166, -0.027, -0.13],
        [s * 0.214, -0.036, -0.052],
        [s * 0.22, -0.031, -0.018],
        [s * 0.17, -0.017, -0.022],
        [s * 0.094, -0.009, -0.058],
      ],
      1,
    )
    fan(
      [s * 0.046, -0.034, 0.083],
      [
        [s * 0.108, -0.052, 0.128],
        [s * 0.141, -0.048, 0.202],
        [s * 0.108, -0.038, 0.193],
        [s * 0.051, -0.028, 0.168],
      ],
      1,
    )
    // Tilt the caudal fin a little so it reads in plan as well as in profile.
    fan(
      [0, 0, 0.323],
      [
        [0, 0.03 * s, 0.338],
        [s * 0.019, s * 0.067, 0.412],
        [s * 0.047, s * 0.12, 0.537],
        [s * 0.049, s * 0.128, 0.573],
        [s * 0.036, s * 0.084, 0.534],
        [s * 0.018, s * 0.043, 0.481],
        [0, 0, 0.466],
      ],
      2,
    )
    for (let k = 0; k < 2; k++) {
      const x = s * (0.084 + k * 0.009),
        y = 0.032 + k * 0.005,
        z = -0.318 - k * 0.003
      const r = k === 0 ? 0.019 : 0.0124
      const top = vertex(x + s * r, y, z, 3 + k),
        bottom = vertex(x - s * r, y, z, 3 + k)
      const count = detail ? 10 : 6
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count
        const m = vertex(x, y + r * Math.cos(a), z + r * Math.sin(a), 3 + k)
        const l = m + (i === count - 1 ? 1 - count : 1)
        indices.push(top, m, l, bottom, l, m)
      }
    }
  }
  fan(
    [0, 0.091, 0.07],
    [
      [0, 0.123, -0.058],
      [0, 0.183, 0.002],
      [0, 0.172, 0.051],
      [0, 0.139, 0.126],
      [0, 0.111, 0.208],
      [0, 0.068, 0.254],
      [0, 0.036, 0.275],
    ],
    1,
  )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('region', new T.Float32BufferAttribute(region, 1))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export const koiVertex = `
attribute float region;
attribute vec2 motion;
#ifdef NG_POND
attribute vec3 coast;
#endif
varying float exposure;
uniform vec2 wind;
varying vec3 skin,eyeLine,shade,ink;
varying vec4 anatomy;
void main(){
  float seconds=motion.x;
  float seed=motion.y;
  vec3 p=position;
  float stroke=seconds*(4.44+.48*sin(seed)) + seed;
  float u=p.z+.427;
  float wave=stroke-6.15*u;
  float gain=.104*u*u+.003;
  p.x+=gain*sin(wave);
  float slope=.208*u*sin(wave)-6.15*gain*cos(wave);
  if(region>.5 && region<1.5)
    p.y+=max(0.,abs(position.x)-.096)*.32*sin(stroke*1.396+position.x*5.);
  mat4 basis=modelMatrix*instanceMatrix;
  vec3 world=(basis*vec4(p,1.)).xyz;
  float size=length(basis[1].xyz);
  float surface=basis[3].y;
  float depth=(.234+.044*cos(seconds*1.32+seed))*size;
  world.y-=depth;
  vec3 view=normalize(cameraPosition-world);
  vec2 slopeUV=world.xz+seconds*(wind*.015+vec2(.13,-.34));
  vec2 ripple=.027*sin(vec2(dot(slopeUV,vec2(4.,8.)),dot(slopeUV,vec2(9.,-4.))))+.022*cos(13.2*slopeUV.yx);
  // Project the submerged animal onto the opaque water sheet along the
  // refracted ray, preserving just enough depth ordering for fins and eyes.
  vec3 ray=-refract(-view,normalize(vec3(ripple.x,1.,ripple.y)),.75019);
  float submergence=max(0.,surface-world.y);
  world.xz+=ray.xz*submergence/max(.44,ray.y);
  #ifdef NG_POND
    // Follow the same triangle as the water paint. Lift just clear of
    // its +3 mm film and keep the projection below the lotus leaves.
    exposure=coast.z;
    world.y=surface+dot(world.xz-basis[3].xz,coast.xy)+.013+clamp(.055*p.y*size,-.004,.012);
  #else
    exposure=1.;
    world.y=surface+.043+clamp(.115*p.y*size,-.006,.014);
  #endif
  shade=normalize(mat3(basis)*vec3(normal.xy,normal.z-slope*normal.x));
  eyeLine=normalize(cameraPosition-world);
  skin=position;
  ink=instanceColor;
  anatomy=vec4(region,seed,submergence,seconds);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

export const koiFragment = `
uniform float daylight;
varying float exposure;
varying vec3 skin,eyeLine,shade,ink;
varying vec4 anatomy;
float spot(vec2 p,vec2 c,vec2 r,float noise){
 float d=length((p-c)/r)+noise;
 return 1.-smoothstep(.88,1.06,d);
}
void main(){
 float facing=clamp(normalize(eyeLine).y,0.,1.);
 if(facing<=.056||exposure<.001)discard;
 float region=anatomy.x,seed=anatomy.y;
 vec3 n=normalize(shade);
 if(dot(eyeLine,n)<0.)n=-n;
 vec2 p=skin.xz;
 float fleck=.118*sin(61.*p.x+seed)*sin(67.*p.y+seed)+.082*cos(112.*p.y-95.*p.x);
 vec3 ivory=vec3(1.,.945,.799);
 float red=spot(p,vec2(.016*sin(seed),-.31),vec2(.061,.07),fleck);
 red+=spot(p,vec2(.032*cos(1.7*seed),-.14),vec2(.094,.087),fleck);
 red+=spot(p,vec2(.071*sin(seed),.019),vec2(.088,.09),fleck);
 red+=spot(p,vec2(.043*cos(seed),.185),vec2(.066,.108),fleck);
 red+=spot(p,vec2(0.,.327),vec2(.04,.04),fleck);
 vec3 color=mix(ivory,ink,min(1.,red));
 float mask=spot(p,vec2(-.085,.087),vec2(.041,.062),fleck);
 mask+=spot(p,vec2(.072,-.231),vec2(.051,.053),fleck);
 color=mix(color,vec3(.039,.036,.031),clamp(mask,0.,1.)*smoothstep(.02,.48,sin(seed*2.7)));
 float alpha=.89;
 if(region<.5){
   vec2 sc=vec2(atan(skin.x,skin.y)*3.95,37.*skin.z);
   sc.y+=.5*mod(floor(sc.x),2.);
   float radius=length((fract(sc)-vec2(.5,.3))*vec2(.91,.8));
   float rim=smoothstep(.43,.56,radius);
   color*=1.-.136*rim*smoothstep(-.268,-.19,p.y);
 }else if(region<2.5){
   float base=region>1.5?.337:-.18;
   float pin=atan(skin.y+abs(skin.x),skin.z-base);
   float thread=.5+.5*cos(pin*59.);
   color=mix(ink,ivory,.52+thread*.38);
   alpha=.59+.19*thread;
 }else if(region<3.5) color=vec3(.95,.62,.22);
 else color=vec3(.008,.015,.022);
 float sun=clamp(daylight*.97+.109,.16,1.06);
 float t=anatomy.w;
 float ripple=sin(31.*p.y+sin(25.*p.x+t*2.)*1.35-t*3.1)+sin(27.*p.x-18.*p.y+t*1.83);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.25,.78,.26)+eyeLine))),39.);
 color*=.62+.43*max(n.y,0.)+.21*pow(max(0.,1.-abs(ripple)),3.);
 color+=vec3(.66,.93,1.)*(glint*.49+.024);
 color*=exp(-anatomy.z*vec3(1.07,.67,.59))*sun;
 float opacity=alpha*smoothstep(.05,.46,facing)*(.68+.32*facing);
 gl_FragColor=vec4(color,opacity*exposure);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
