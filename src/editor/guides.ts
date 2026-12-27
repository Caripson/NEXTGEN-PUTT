import { patchCorners, trackSection, type Course } from '../course/geometry'
import { isTrack, offset, type Part, type Point } from '../course/model'
import { isPassage, passage, vertices } from '../course/obstacles'
import { reach } from './palette'

type Pixel = { x: number; y: number }
type Project = (p: Point) => Pixel
type Path = { stroke: string; fill: string; width: number; dash: string; d: string }
const xy = (x: number, y: number) => `${Math.round(100 * x) / 100} ${Math.round(100 * y) / 100}`
const pos = ({ x, y }: Pixel) => xy(x, y)

/** The edit camera and hit testing use CSS pixels. Keep the guides in the same
 * units. A vector layer avoids clearing and compositing a high-DPI canvas on
 * each pan. Batch paths by style within each layer and reuse their DOM nodes. */
export class Guides {
  private layers: Path[] = []
  private batch = new Map<string, Path>()
  constructor(private project: Project) {}
  layer() {
    this.batch.clear()
  }
  private path(d: string, stroke: string, width: number, fill = 'none', dash = 'none') {
    const key = [stroke, width, fill, dash].join('/')
    const path = this.batch.get(key)
    if (path) path.d += d
    else {
      const next = { stroke, width, fill, dash, d }
      this.batch.set(key, next)
      this.layers.push(next)
    }
  }
  write(root: SVGSVGElement) {
    for (const [i, path] of this.layers.entries()) {
      const node =
        root.children[i] ??
        root.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
      const set = (name: string, value: string) => {
        if (node.getAttribute(name) !== value) node.setAttribute(name, value)
      }
      set('d', path.d)
      set('stroke', path.stroke)
      set('fill', path.fill)
      set('stroke-width', String(path.width))
      set('stroke-dasharray', path.dash)
    }
    while (root.childElementCount > this.layers.length) root.lastElementChild!.remove()
  }
  line(a: Point, b: Point, color: string, w = 1) {
    this.path(`M${pos(this.project(a))}L${pos(this.project(b))}`, color, w)
  }
  private disc({ x, y }: Pixel, r: number, fill: string, border: string, width: number, dash?: string) {
    const arc = `a${r} ${r} 0 1 0 `
    this.path(`M${xy(x - r, y)}${arc}${r * 2} 0${arc}${-r * 2} 0Z`, border, width, fill, dash)
  }
  circle(p: Point, r: number, fill: string, border = '#082637', width = 1.6) {
    this.disc(this.project(p), r, fill, border, width)
  }
  mark(p: Part, yaw: number) {
    if (p.kind === 'tee') {
      this.circle(p, 8, '#fff8e4')
      this.line(p, offset(p, p.yaw, 0.42), '#fff8e4', 2)
    } else if (p.kind === 'cup') {
      this.circle(p, 7, '#092336', '#fff8e4')
      const { x, y } = this.project(p)
      this.path(`M${xy(x - 1, y - 2)}v-21h1l14 5-13 5v11Z`, 'none', 0, '#ff5948')
    } else if (p.kind === 'landing' || p.kind === 'ramp') {
      const center = trackSection(p, p.kind === 'ramp' ? 0.68 : 0.33).center
      const a = this.project(center)
      if (p.kind === 'landing') this.disc(a, 13, 'none', '#9dfcf1', 2, '4 3')
      else {
        const angle = ((p.yaw - yaw) * Math.PI) / 180
        const c = Math.cos(angle),
          s = Math.sin(angle)
        const at = (x: number, y: number) => xy(a.x + x * c - y * s, a.y + x * s + y * c)
        for (const y of [0, 6]) this.path(`M${at(-7, y)}L${at(0, y - 4)} ${at(7, y)}`, '#9dfcf1', 2)
      }
    }
  }
  cursor({ x, y }: Pixel) {
    this.path(`M${xy(x - 9, y)}h18M${xy(x, y - 9)}v18`, '#ffffffec', 1.7)
  }
  outline(c: Course, p: Part, accent: string) {
    this.layer()
    const fill = (points: Point[]) => {
      this.path('M' + points.map((q) => pos(this.project(q))).join('L') + 'Z', 'none', 0, accent + '4d')
    }
    for (const f of c.faces) if (f.owner.id === p.id && !f.roof) fill([f.a, f.b, f.c])
    if (p.kind === 'water' || p.kind === 'sand') fill(patchCorners(p))
    for (const w of c.walls) if (w.owner.id === p.id) this.line(w.a, w.b, accent, 3)
    if (p.id === 'cursor' && isTrack(p)) {
      if (p.kind === 'green')
        fill(Array.from({ length: 36 }, (_, i) => offset(p, i * 10, p.width! / 2)))
      else {
        const sample = Array.from({ length: 17 }, (_, i) => trackSection(p, i / 16))
        fill([...sample.map((a) => a.left), ...sample.reverse().map((a) => a.right)])
      }
    }
    if (!isTrack(p)) {
      const r = reach(p)
      if (p.kind === 'wedge') fill([...vertices(p)])
      else if (isPassage(p.kind)) {
        const { at, half, side, radius } = passage(p)
        for (const s of [-1, 1]) {
          const x = s * side
          fill([
            at(x - radius, 0, -half),
            at(x + radius, 0, -half),
            at(x + radius, 0, half),
            at(x - radius, 0, half),
          ])
        }
        this.line(at(0, 0, -half), at(0, 0, half), accent, 2)
      } else if (p.kind === 'rail') this.line(offset(p, p.yaw, -r), offset(p, p.yaw, r), accent, 4)
      else if (!['tee', 'cup', 'sand', 'water'].includes(p.kind)) {
        const ring = Array.from({ length: 32 }, (_, i) => offset(p, (i * 360) / 32, r))
        for (let i = 0; i < 32; i++) this.line(ring[i], ring[(i + 1) % 32], accent, 1.8)
        this.line(p, offset(p, p.yaw, r), accent, 2)
      }
    }
  }
}
