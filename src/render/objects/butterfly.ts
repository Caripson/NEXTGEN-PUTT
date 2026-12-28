import * as T from 'three'

/** Pairs of asymmetric forewings and scalloped hindwings. Polar coordinates
 * on each wing keep the veins attached through the entire wing stroke. */
export function butterflyGeometry(detail: boolean) {
  const p: number[] = [],
    domain: number[] = [],
    index: number[] = []
  const v = (x: number, y: number, z: number, r = 0, a = 0, w = 0) => {
    p.push(x, y, z)
    domain.push(r, a, w)
    return p.length / 3 - 1
  }
  for (const s of [-1, 1]) {
    for (const wing of [1, 2]) {
      const count = detail ? 64 : 32,
        hind = wing === 2
      const root = hind ? 0.027 : -0.093
      const base = v(0.021 * s, 0, root, 0, 0.5, wing)
      for (let i = 0; i <= count; i++) {
        const u = i / count
        const a = hind ? -0.14 + 1.75 * u : -1.38 + 1.69 * u
        const k = hind
          ? 0.291 + 0.056 * Math.sin(3.14 * u) - 0.114 * u ** 6 + 0.017 * Math.sin(48 * u)
          : 0.19 + 0.358 * Math.sin(2.84 * u) ** 1.17 + 0.056 * Math.sin(7.5 * u) - 0.132 * u ** 6
        const prev = v(
          s * (0.021 + k * Math.cos(a)),
          0.044 * k * Math.sin(u * 5),
          root + k * Math.sin(a),
          1,
          u,
          wing,
        )
        if (i) index.push(base, prev - 1, prev)
      }
    }
    for (let i = 0; i <= 7; i++) {
      const a = i / 7,
        x = s * (0.012 + 0.039 * a + 0.066 * a * a),
        z = -0.131 - 0.194 * a
      const size = 0.003 + Math.max(a - 0.8, 0) * 0.021
      const n = v(x - size, 0.083 * a, z)
      v(x + size, 0.083 * a, z)
      if (i) index.push(n - 2, n - 1, n, n - 1, n, n + 1)
    }
  }
  const count = detail ? 12 : 6
  for (const [j, [z, r]] of [
    [-0.17, 0.003],
    [-0.143, 0.031],
    [-0.11, 0.023],
    [-0.064, 0.041],
    [0.024, 0.029],
    [0.06, 0.023],
    [0.13, 0.027],
    [0.21, 0.008],
    [0.218, 0.003],
  ].entries()) {
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count
      const k = v(r * Math.cos(a), r * Math.sin(a), z)
      if (!j) continue
      const l = k + (i === count - 1 ? 1 - count : 1)
      index.push(k - count, k, l, l, l - count, k - count)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('domain', new T.Float32BufferAttribute(domain, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export const butterflyVertex = `
attribute vec3 domain;
attribute vec2 motion;
varying vec3 wing,accent;
varying float reflection;
void main(){
 float t=motion.x, seed=motion.y;
 vec3 p=position;
 float rise=.5+.5*sin(2.13*t+seed);
 float beat=sin((28.+2.6*cos(seed))*t+2.6*sin(3.1*t+seed)+.54*p.z+seed);
 float angle=.38+.21*rise+.79*(.61+rise*.39)*beat;
 if(domain.z>.5){
   float arm=max(0.,abs(p.x)-.021);
   p.y+=arm*sin(angle);
   p.x=sign(p.x)*(.021+arm*cos(angle));
 }
 mat4 basis=modelMatrix*instanceMatrix;
 vec3 world=(basis*vec4(p,1.)).xyz;
 vec3 normalView=normalize(mat3(basis)*vec3(-sign(p.x)*sin(angle),cos(angle),0.));
 reflection=abs(dot(normalView,normalize(cameraPosition-world)));
 wing=domain;accent=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const butterflyFragment = `
uniform float daylight;
varying vec3 wing,accent;
varying float reflection;
void main(){
 float r=wing.x, a=wing.y;
 vec3 blue=accent*(.62+reflection*.66);
 vec3 velvet=vec3(.013,.012,.026);
 vec3 pigment=velvet;
 if(wing.z>.5){
   float field=sin(28.*a+sin(11.*a))*sin(36.*r)*.4+.55;
   float rays=abs(sin(a*(wing.z>1.5?25.13:28.27)+1.2*sin(3.14*r)));
   float veins=smoothstep(.03,.095,rays);
   float scallop=r+.024*cos(51.*a);
   float body=smoothstep(.013,.09,a)*(1.-smoothstep(.88,.96,a))*(1.-smoothstep(.71,.81,scallop));
   body*=smoothstep(.11,.29,r);
   pigment=mix(velvet,blue*vec3(.87,.86,.92)+.062*field,body*(.57+.43*veins));
   float pearls=smoothstep(.52,.81,rays)*(1.-smoothstep(.018,.056,abs(scallop-.884)));
   pigment=mix(pigment,vec3(.95,.918,.78),pearls);
   pigment+=vec3(.093,.069,.023)*smoothstep(.961,.996,r);
 }
 gl_FragColor=vec4(pigment*(.28+daylight*.96),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
