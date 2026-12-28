import * as T from 'three'

/** One tapered culm from foot to tip. The leaf sheath scars share the shaft
 * vertices, so grazing light cannot open a gap between the rings and stalk. */
export function culm(detail: boolean) {
  if (!detail) return new T.CylinderGeometry(0.318, 0.5, 1, 7)
  const profile = [{ s: 0, bulge: 1 }]
  for (let i = 1; i < 12; i++) {
    profile.push(
      { s: (i - 0.056) / 12, bulge: 1 },
      { s: i / 12, bulge: 1.074 },
      { s: (i + 0.029) / 12, bulge: 1.017 },
    )
  }
  profile.push({ s: 1, bulge: 1 })
  const radial = 9
  const geo = new T.CylinderGeometry(0.318, 0.5, 1, radial, profile.length - 1)
  const pos = geo.getAttribute('position')
  for (const [j, { s, bulge }] of profile.reverse().entries()) {
    const radius = bulge * (0.5 - 0.182 * s)
    for (let i = 0; i <= radial; i++) {
      const a = (i * Math.PI * 2) / radial
      pos.setXYZ(j * (radial + 1) + i, Math.sin(a) * radius, s - 0.5, Math.cos(a) * radius)
    }
  }
  // Analytic vertex normals keep the cylinder's seam smooth. The shader
  // supplies the fine raised bands and the groove along the internode.
  return geo
}
