import { Float32BufferAttribute, type InstancedBufferGeometry } from 'three'

/** One cupped cherry blossom petal. A darker, folded midrib runs from the
 * narrow base to the notch between the two lobes. Coordinates are in metres.
 * The two halves share the midrib. They turn together as the petal falls. */
export function petalShape(g: InstancedBufferGeometry) {
  const pos: number[] = []
  const ix: number[] = []
  const rows = [
    // Length along midrib, half width, edge curl, lift at centre, lobe height (mm)
    [-20, 1, 0.3, 0, 0],
    [-13, 6, 1.4, -1.6, 0],
    [-5, 11, 3.3, -2.2, 0],
    [5, 13, 4.2, -1.3, 0],
    [13, 11.7, 3.8, 0.8, 0],
    [16, 5.6, 1.9, 2.8, 5],
  ]
  for (const [i, [y, w, curl, z, tip]] of rows.entries()) {
    for (const side of [-1, 0, 1]) {
      pos.push(
        side * w * 0.001,
        (y + Math.abs(side) * tip) * 0.001,
        (z + curl * Math.abs(side)) * 0.001,
      )
      if (i && side !== -1) {
        const k = pos.length / 3 - 1
        ix.push(k - 4, k - 3, k - 1, k - 1, k - 3, k)
      }
    }
  }
  g.setIndex(ix)
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
}

/** Light both faces of the same thin surface. Rotate in world space so
 * orbiting the camera reveals the fold and never turns a petal to face it. */
export const petalVertex = `
mat2 spin(float a){
 float c=cos(a), s=sin(a);
 return mat2(c,s,-s,c);
}
void blossom(inout vec4 view, out vec4 paint, float phase, float size, float opacity){
 float t=seconds*(.74+.61*seed.w);
 mat2 flutter=spin(.86*sin(3.21*t+phase)+.32*sin(t*1.67));
 mat2 roll=spin(phase+.54*t+.21*cos(t*.81));
 mat2 sway=spin(.68*sin(t*1.5+seed.x*11.)+.53*phase);
 vec3 leaf=position*size;
 vec3 n=normal;
 leaf.xy=flutter*leaf.xy; n.xy=flutter*n.xy;
 leaf.yz=roll*leaf.yz; n.yz=roll*n.yz;
 leaf.xz=sway*leaf.xz; n.xz=sway*n.xz;
 view.xyz+=mat3(viewMatrix)*leaf;
 float edge=smoothstep(.002,.011,abs(position.x));
 float tint=clamp(.19+position.y*14.+edge*.35+.45*seed.z,0.,1.);
 vec3 pink=mix(vec3(1.,.427,.568),vec3(1.,.962,.891),tint);
 float light=.49+.37*abs(dot(n,sun))+.14*abs(n.y);
 paint=vec4(pink*light*mix(vec3(.44,.47,.666),vec3(1.09,1.04,1.03),bright),.96*opacity);
}
`
