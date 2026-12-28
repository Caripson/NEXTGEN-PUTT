import { DEG, offset } from '../../course/model'
import type { Model } from './kit'

/** Painted iron lighthouse on a rough stone footing. The model, landing,
 * spiral arrangement of windows and lantern are shared by Studio and the sound. */
export function beacon(m: Model) {
  const { p, at, solid, metal, filament, ashlar: stone, painted: paint, h, box, detail } = m
  const red = p.color ?? '#b63327',
    iron = '#262d34',
    cream = '#faf1d5'
  solid(stone, 'round', 0, 0.035, 0, 0.393, 0.142, 0.393, '#887564')
  const n = detail ? 24 : 12
  const side = (i: number, y: number) =>
    offset(p, p.yaw + (i * 360) / n, (0.167 - 0.0447 * y) * h, 0, y * h)
  for (let i = 0; i < n; i++) {
    for (const [low, high, tone] of [
      [0.084, 0.536, cream],
      [0.536, 0.657, red],
      [0.657, 0.76, cream],
    ] as const) {
      paint.quad(side(i, low), side(i, high), side(i + 1, high), side(i + 1, low), tone)
    }
  }
  solid(paint, 'round', 0, 0.089, 0, 0.364, 0.038, 0.364, iron)
  solid(metal, 'round', 0, 0.734, 0, 0.305, 0.048, 0.305, iron)
  solid(paint, 'round', 0, 0.769, 0, 0.349, 0.036, 0.349, red)
  solid(metal, 'round', 0, 0.787, 0, 0.36, 0.011, 0.36, iron)
  solid(paint, 'round', 0, 0.806, 0, 0.193, 0.066, 0.193, cream)
  solid(filament, 'round', 0, 0.865, 0, 0.149, 0.111, 0.149, '#ffb74a')
  solid(metal, 'cone', 0, 0.95, 0, 0.237, 0.086, 0.237, red)
  solid(metal, 'round', 0, 0.916, 0, 0.241, 0.021, 0.241, iron)
  if (detail) {
    const steps = 16
    const q = (j: number, y: number, r: number) => offset(p, p.yaw + (j * 360) / steps, r * h, 0, y * h)
    for (let i = 0; i < steps; i++) {
      m.beam(metal, q(i, 0.786, 0.161), q(i, 0.86, 0.161), 0.0061, iron)
      m.beam(metal, q(i, 0.86, 0.161), q(i + 1, 0.86, 0.161), 0.005, iron)
      m.beam(metal, q(i, 0.829, 0.161), q(i + 1, 0.829, 0.161), 0.003, iron)
      m.beam(metal, q(i, 0.813, 0.086), q(i, 0.928, 0.086), 0.0079, iron)
      m.beam(metal, q(i, 0.748, 0.17), q(i, 0.706, 0.127), 0.0131, iron, 'box')
    }
    for (let i = 0; i < 11; i++) {
      const j = 18 + i * 5,
        a = (p.yaw + (j * 360) / steps) * DEG
      const t = 0.231 + i * 0.038
      const r = 0.167 - 0.0447 * t
      paint.put('box', q(j, t, r - 0.01), 0.044 * h, 0.07 * h, 0.032 * h, iron, a)
      m.chamber.put('box', q(j, t, r + 0.004), 0.032 * h, 0.058 * h, 0.009 * h, '#184155', a)
      metal.put('box', q(j, t, r + 0.011), 0.034 * h, 0.004 * h, 0.003 * h, iron, a)
      metal.put('box', q(j, t, r + 0.011), 0.004 * h, 0.058 * h, 0.003 * h, iron, a)
    }
    box(m.wood, 0, 0.154, -0.158, 0.076, 0.148, 0.026, '#50251b')
    box(paint, 0, 0.142, -0.168, 0.059, 0.119, 0.012, red)
    solid(metal, 'orb', 0.02, 0.126, -0.176, 0.007, 0.007, 0.007, '#e79516')
    solid(metal, 'rod', 0, 1.003, 0, 0.005, 0.075, 0.005, iron)
    solid(metal, 'orb', 0, 1.019, 0, 0.014, 0.014, 0.014, '#e79516')
  }
  return at(0, 0.865, 0)
}
