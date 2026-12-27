import { Art } from '../art'
import { point } from '../../course/model'
export function hullArt(detail: boolean) {
  const hull = new Art({ mesh: 'teak', box: 'teak', rod: 'teak' })
  const at = (u: number, y: number, side: number) => point(u * 4.85, y, side)
  const curve = (u: number) => Math.pow(Math.abs(u) * 2, 3) * 0.33
  for (let j = 0; j < 20; j++) {
    const t = j / 20 - 0.5,
      u = (j + 1) / 20 - 0.5
    const cross = (s: number, side: number, y: number) => {
      const w = (0.065 + Math.sin((s + 0.5) * Math.PI) ** 0.72 * 0.47) * side
      return at(s, y + curve(s), w * (0.83 + y * 0.45))
    }
    for (const sig of [-1, 1]) {
      const colors = ['#602e25', '#008384', '#f59b27', '#73372a', '#e6803b']
      for (let i = 0; i < 5; i++) {
        const a = i * 0.102 - 0.069,
          b = a + 0.106
        hull.quad(cross(t, sig, a), cross(u, sig, a), cross(u, sig, b), cross(t, sig, b), colors[i])
      }
      hull.beam(cross(t, sig, 0.45), cross(u, sig, 0.45), 0.061, '#4e2e25')
    }
    hull.quad(cross(t, -1, 0.27), cross(u, -1, 0.27), cross(u, 1, 0.27), cross(t, 1, 0.27), '#5a332b')
  }
  for (const x of [-0.32, -0.1, 0.13]) {
    hull.put('box', at(x, 0.45, 0), 0.24, 0.05, 1, '#cf7440')
  }
  for (const side of [-0.45, 0.45]) {
    hull.beam(at(-0.29, 0.34, side), at(-0.31, 1.22, side), 0.034, '#38242b')
    hull.beam(at(0.07, 0.34, side), at(0.12, 1.22, side), 0.034, '#38242b')
    hull.quad(
      at(-0.36, 1.17, side * 1.34),
      at(0.17, 1.17, side * 1.34),
      at(0.17, 1.36, 0),
      at(-0.36, 1.36, 0),
      '#e64923',
      '#ff9d37',
    )
    hull.beam(at(-0.36, 1.175, side * 1.34), at(0.17, 1.175, side * 1.34), 0.043, '#ffd56e')
  }
  hull.put('box', at(-0.43, 0.68, 0), 0.54, 0.41, 0.42, '#293943', 0, 0, 0.24)
  hull.beam(at(-0.41, 0.7, 0), at(-0.98, -0.21, 0), 0.072, '#332d34')
  hull.beam(at(0.45, 0.39, 0), at(0.58, 1.4, 0), 0.14, '#5a3020', 'box')
  hull.beam(at(0.5, 0.8, 0), at(0.55, 1.17, 0), 0.17, '#e81e33', 'box')
  for (let i = 0; i < 6; i++)
    hull.beam(
      at(0.56, 1.19, i * 0.013),
      at(0.48 - i * 0.024, 0.75 + 0.061 * i, 0.044 * i),
      0.063,
      ['#ff3e42', '#ffc32c', '#12bcaf'][i % 3],
      'box',
    )
  hull.put('taper', at(-0.245, 0.77, 0), 0.35, 0.61, 0.32, '#15455f')
  hull.put('orb', at(-0.24, 1.061, 0), 0.214, 0.243, 0.224, '#9b5031')
  hull.put('cone', at(-0.238, 1.195, 0), 0.49, 0.192, 0.49, '#ffb74f')
  if (detail) {
    for (let i = 0; i < 27; i++)
      for (const side of [-1, 1]) {
        const u = i / 27
        hull.put(
          'leaf',
          at(-0.49 - 0.74 * u, 0.047, side * (0.33 + 0.94 * u + 0.04 * Math.sin(i))),
          0.6 - 0.3 * u,
          0.05,
          0.083,
          '#bde6cf',
        )
      }
  }
  return hull
}
export function longtail(detail: boolean) {
  return hullArt(detail).build(false)
}
