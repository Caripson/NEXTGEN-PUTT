import * as T from 'three'

/** Unit extrusion with a continuous radius across the grain. Separate end
 * normals preserve clean butt joints. The full face still lands at ±0.5
 * on both axes at contact height, independently of the length of a run. */
export function moulding(lip: boolean) {
  const shape = new T.BufferGeometry()
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const n = 3
  const rx = lip ? 0.063 : 0.048
  const ry = lip ? 0.258 : 0.029
  const cornerCount = 4 * (n + 1)
  for (let corner = 0; corner < 4; corner++) {
    const c = corner * Math.PI * 0.5
    const x0 = Math.sign(Math.cos(c + Math.PI * 0.25)) * (0.5 - rx)
    const y0 = Math.sign(Math.sin(c + Math.PI * 0.25)) * (0.5 - ry)
    for (let i = 0; i <= n; i++) {
      const angle = c + Math.PI * 0.5 * (i / n)
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const a = positions.length / 3,
        b = (a + 2) % (cornerCount * 2)
      for (const z of [-0.5, 0.5]) {
        positions.push(x0 + rx * x, y0 + ry * y, z)
        const nx = x / rx,
          ny = y / ry,
          length = Math.hypot(nx, ny)
        normals.push(nx / length, ny / length, 0)
      }
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  for (const end of [0, 1]) {
    const center = positions.length / 3
    positions.push(0, 0, end - 0.5)
    normals.push(0, 0, 2 * end - 1)
    for (let i = 0; i < cornerCount; i++) {
      const j = 6 * i + 3 * end
      positions.push(positions[j], positions[j + 1], positions[j + 2])
      normals.push(0, 0, 2 * end - 1)
      const a = center + 1 + i,
        b = center + 1 + ((i + 1) % cornerCount)
      if (end) indices.push(center, a, b)
      else indices.push(center, b, a)
    }
  }
  shape.setIndex(indices)
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return shape
}
