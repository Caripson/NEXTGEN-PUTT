import { islandSoil } from '../course/landform'
import { swatches } from '../course/finishes'
import { outline, finishOf, isPatch } from '../course/contour'
import { objects, objectTints, designBounds } from '../course/objects'
import { isPassage, vertices } from '../course/obstacles'
import { reach } from './palette'
import { compile, patchCorners, movingWalls, R } from '../course/geometry'
import { clamp, offset, type Hole, type Point } from '../course/model'
/** A small local plan view, also usable on devices with no WebGL readback. */
export function thumbnail(h: Hole) {
  if (typeof document === 'undefined') return ''
  const c = compile(h)
  const { minX, maxX, minZ, maxZ } = designBounds(c)
  const scenery = h.parts.filter((p) => p.kind === 'decor')
  const w = 384,
    v = 216
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = v
  // Each plan is read back immediately as a PNG. Keep these small surfaces
  // off the 3D queue so a playlist import needn't wait for every game frame.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return ''
  const bg = ctx.createLinearGradient(0, 0, w, v)
  bg.addColorStop(0, '#1b5469')
  bg.addColorStop(1, '#0c293f')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, v)
  ctx.strokeStyle = '#ffffff0b'
  ctx.lineWidth = 1
  for (let i = 0; i < w; i += 16) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, v)
    ctx.moveTo(0, i)
    ctx.lineTo(w, i)
    ctx.stroke()
  }
  const wide = maxZ - minZ > maxX - minX
  const width = wide ? maxZ - minZ : maxX - minX,
    height = wide ? maxX - minX : maxZ - minZ
  const factor = Math.min((w - 65) / Math.max(width, 0.1), (v - 36) / Math.max(height, 0.1))
  const xy = (p: Point): [number, number] => {
    const a = (p.x - (minX + maxX) / 2) * factor,
      b = (p.z - (minZ + maxZ) / 2) * factor
    return [w / 2 + (wide ? -b : a), v / 2 + (wide ? a : b) - p.y * 0.45]
  }
  const poly = (points: Point[], color: string) => {
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.beginPath()
    points.forEach((p) => ctx.lineTo(...xy(p)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  // Keep the plan legible on a phone. Markers use the footprint of the
  // actual decoration and sit behind the playable deck.
  const disc = (p: Point, r: number, fill: string) => {
    const [x, y] = xy(p)
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const p of h.parts)
    if (p.kind === 'island') {
      const soil = islandSoil(p, h.conditions.place)
      poly(
        outline(p),
        p.color ?? (soil === 'rock' ? '#8f8077' : soil === 'moss' ? '#758857' : '#e0be82'),
      )
    }
  for (const p of scenery) {
    const id = p.decor ?? 'palm',
      group = objects[id].group
    const radius = clamp(reach(p) * factor, 2, 60)
    const color =
      p.color ??
      objectTints[id] ??
      {
        nature: '#6fad74',
        buildings: '#e9be87',
        terrain: '#baa78e',
        waterfront: '#82d4da',
        details: '#eb9a63',
      }[group]
    disc(p, radius + 1.5, '#0418317a')
    if (group === 'buildings') {
      const side = (radius / factor) * 0.75
      const points = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([x, z]) => offset(p, p.yaw, z * side, x * side))
      poly(points, color)
      poly([points[1], points[2], p], '#04183142')
    } else {
      disc(p, radius, color)
      if (radius >= 4) disc(offset(p, p.yaw, (radius * 0.29) / factor), 0.58 * radius, '#fffada39')
    }
  }
  for (const f of c.faces.sort((a, b) => a.a.y - b.a.y))
    if (!f.roof)
      poly([f.a, f.b, f.c], f.owner.color ?? (f.surface === 'wood' ? '#d99263' : h.conditions.turf))
  for (const p of h.parts) if (isPatch(p)) poly(patchCorners(p), p.color ?? swatches[finishOf(p)!])
  for (const p of h.parts) {
    if (p.kind === 'wedge') poly([...vertices(p)], '#e08b51')
    if (isPassage(p.kind)) poly(patchCorners(p), '#08182b66')
  }
  ctx.lineCap = 'round'
  for (const wall of [...c.walls, ...c.movers.flatMap((p) => movingWalls(p, 0, p.y + R))]) {
    const kind = wall.owner.kind
    const arch = isPassage(kind) || kind === 'gate'
    const hazard = arch || kind === 'wedge' || kind === 'bumper' || c.movers.includes(wall.owner)
    ctx.lineWidth = Math.max(2, 2 * wall.radius * factor)
    ctx.strokeStyle = hazard ? (arch ? '#fbb46e' : '#ff7160') : '#ffdaa1'
    ctx.beginPath()
    ctx.moveTo(...xy(wall.a))
    ctx.lineTo(...xy(wall.b))
    ctx.stroke()
  }
  for (const p of h.parts) {
    if (p.kind === 'tee') {
      ctx.fillStyle = '#fffbec'
      ctx.beginPath()
      ctx.arc(...xy(p), 5, 0, Math.PI * 2)
      ctx.fill()
    }
    if (p.kind === 'cup') {
      const [x, y] = xy(p)
      ctx.fillStyle = '#062135'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff9ea'
      ctx.fillRect(x - 1, y - 20, 2, 20)
      ctx.fillStyle = '#ff614a'
      ctx.beginPath()
      ctx.moveTo(x + 1, y - 20)
      ctx.lineTo(x + 17, y - 15)
      ctx.lineTo(x + 1, y - 10)
      ctx.fill()
    }
  }
  return canvas.toDataURL('image/png')
}
