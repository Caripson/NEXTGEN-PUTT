import { routeSections } from './route'
import { islands } from '../course/landform'
import { isolines } from './planting'
import { clearance, type Timing } from './timing'
import { driveLine } from '../course/motion'
import { phaseAt } from '../course/geometry'
import { animalPath, animalPose, animalRadius, canRoute } from '../course/fauna'
import { orbit } from '../course/kinematics'
import type { Survey } from './survey'
import type { Sculpt } from './sculpt'
import { effectiveMound, outline, isPatch } from '../course/contour'
import { patchCorners, trackSection, type Course } from '../course/geometry'
import { middle } from './selection'
import { unit } from './reshape'
import type { EdgeHandle } from './edges'
import { graduations, planScale, type gauge, type beamGauge } from './measure'
import type { Lab } from './lab'
import { category, colours } from './spread'
import type { StudyPoint } from './study'
import type { Sketch } from './sketch'
import { blend, distance, isTrack, offset, type Part, type Point } from '../course/model'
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
  private edgeTags = new Map<Path, string>()
  private handle?: { path: Path; dimension: string }
  private labels: { at: Pixel; text: string; fill: string; size: number }[] = []
  private text(at: Pixel, text: string, fill: string, size: number) {
    this.labels.push({ at, text, fill, size })
  }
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
    // All values here are local geometry and text nodes, never HTML.
    while (root.lastElementChild?.localName === 'text') root.lastElementChild.remove()
    for (const [i, path] of this.layers.entries()) {
      const node =
        root.children[i] ??
        root.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
      const set = (name: string, value: string) => {
        if (node.getAttribute(name) !== value) node.setAttribute(name, value)
      }
      if (this.handle?.path === path) set('data-dimension', this.handle.dimension)
      else if (node.hasAttribute('data-dimension')) node.removeAttribute('data-dimension')
      const edge = this.edgeTags.get(path)
      if (edge) set('data-edge', edge)
      else if (node.hasAttribute('data-edge')) node.removeAttribute('data-edge')
      set('d', path.d)
      set('stroke', path.stroke)
      set('fill', path.fill)
      set('stroke-width', String(path.width))
      set('stroke-dasharray', path.dash)
      set('stroke-linejoin', 'round')
      set('stroke-linecap', 'round')
    }
    while (root.childElementCount > this.layers.length) root.lastElementChild!.remove()
    for (const { at, text, fill, size } of this.labels) {
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      label.setAttribute('x', String(at.x))
      label.setAttribute('y', String(at.y + size * 0.34))
      label.setAttribute('fill', fill)
      label.setAttribute('text-anchor', 'middle')
      label.setAttribute('font-size', String(size))
      label.textContent = text
      root.appendChild(label)
    }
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
  beam(g: ReturnType<typeof beamGauge>, pigment: string) {
    this.layer()
    this.line(g.head, g.target, '#04293f', 4)
    this.line(g.head, g.target, '#fff5b4', 1.8)
    const ring = Array.from({ length: 48 }, (_, i) =>
      pos(this.project(offset(g.target, i * 7.5, g.settings.radius))),
    )
    this.path('M' + ring.join('L') + 'Z', pigment, 2.4, pigment + '1f', '7 4')
    const { x, y } = g.drag
    this.path('M' + pos(g.end) + 'L' + pos(g.drag), '#f8f2af', 1.5, 'none', '3 5')
    this.layer()
    this.disc(g.drag, 23, '#03223754', '#d4fff5', 1, '3 4')
    this.handle = { path: this.layers[this.layers.length - 1], dimension: 'spotlight' }
    this.disc(g.drag, 16, pigment, '#04293f', 2)
    this.disc(g.drag, 7, 'none', '#04293f', 1.6)
    const cross = 'M' + xy(x - 13, y) + 'h26M' + xy(x, y - 13) + 'v26'
    this.path(cross, '#fefbf3', 3.3)
    this.path(cross, '#04293f', 1.62)
  }
  timing(t: Timing, inspect: boolean) {
    const p = t.active
    const x = t.probe(),
      space = t.scenic ? 1 : clearance(p, t.time, x)
    const extent = Math.max(0.65, reach(p) * 1.03)
    const line = space > 0 ? '#64ffe1' : '#ff9679'
    const route = t.tab === 'path'
    // During playback hide the draggable handles. In the 3D inspector
    // show the model unobstructed. A tap pauses and restores all handles.
    if (route && t.playing && inspect) return
    if (canRoute(p) && (!inspect || route)) {
      const points = p.route
        ? driveLine(p)
        : t.scenic
          ? animalPath(p)
          : Array.from({ length: 61 }, (_, i) => orbit(p, i * 6).a)
      const curve = 'M' + points.map((q) => pos(this.project(q))).join('L')
      if (route && t.playing) {
        this.path(curve, '#86ffebac', 1.5, 'none', '4 6')
        return
      }
      this.path(curve, '#05243499', 4.6)
      this.path(curve, route ? '#86ffeb' : '#fffadd', 1.8, 'none', '5 4')
      if (route) {
        const m = t.motion
        const current = t.scenic
          ? { a: animalPose(p, t.time).at, radius: animalRadius(p) }
          : orbit(p, phaseAt(p, t.time))
        const rim = Array.from({ length: 36 }, (_, i) =>
          pos(this.project(offset(current.a, i * 10, current.radius))),
        )
        this.path('M' + rim.join('L') + 'Z', '#ff836e', 2.4, 'none', '4 3')
        const centre = this.project(p)
        this.disc(centre, 4, '#021927', '#fffde0', 1.4)
        for (const [i, pin] of m.points.entries()) {
          const at = this.project(pin)
          const active = i === m.index
          const ink = active ? (m.issue ? '#ff8b76' : '#74ffe5') : '#fef1d4'
          this.disc(at, 23, '#0b244433', ink, active ? 2 : 1, active ? 'none' : '3 5')
          this.disc(at, 13.3, '#041d2d', ink, 2)
          this.text(at, (i + 1).toString(), ink, 13)
          if (p.route?.pins[i].hold) {
            this.disc({ x: at.x + 13, y: at.y - 13 }, 5.1, '#ffb835', '#041d2d', 1.6)
          }
        }
        return
      }
    }
    if (!inspect) {
      for (const [i, q] of t.parts.entries()) {
        if (p.id === q.id) continue
        const base = this.project(q)
        this.disc(base, 11, '#102937db', '#fff5dc', 1.8)
        this.text(base, String(i + 1), '#fff5dc', 11)
      }
    }
    const a = offset(p, p.yaw, extent, x, 0.014),
      b = offset(p, p.yaw, -extent, x, 0.014)
    const path = 'M' + pos(this.project(a)) + 'L' + pos(this.project(b))
    this.path(path, '#032b40ad', 4, 'none', '5 6')
    this.path(path, line, 2, 'none', '5 6')
    this.circle(a, 3.8, line)
    this.circle(b, 5.5, line)
  }
  scale(area: { left: number; top: number; right: number; bottom: number }, avoid: Pixel[]) {
    const a = this.project({ x: 0, y: 0, z: 0 })
    const b = this.project({ x: 1, y: 0, z: 0 })
    const scale = planScale(area, Math.hypot(a.x - b.x, a.y - b.y), avoid)
    if (!scale) return
    const { x, y, pixels, label } = scale
    let stroke = 'M' + xy(x, y) + 'h' + pixels.toFixed(2)
    for (let i = 0; i <= 4; i++)
      stroke += 'M' + xy(x + (pixels * i) / 4, y) + 'v-' + (i % 2 === 0 ? 6 : 3)
    this.layer()
    this.path(stroke, '#072336d9', 3.65)
    this.path(stroke, '#acdedf', 1.45)
    this.text({ x: x + pixels / 2, y: y - 15 }, label, '#ddfafa', 12)
    this.layer()
  }
  private divisions(g: EdgeHandle, part: Part, fixed: Pixel, ink: string, color: string) {
    const dx = g.base.x - fixed.x,
      dy = g.base.y - fixed.y
    const span = Math.hypot(dx, dy)
    const lane = g.key === 'length' && isTrack(part) ? part : undefined
    let stroke = ''
    for (const { t, major } of graduations(g.value, span)) {
      const world = lane ? trackSection(lane, g.side === 1 ? t : 1 - t).center : blend(g.fixed, g.at, t)
      const pixel = this.project(world)
      const r = (g.side * (major ? 9.5 : 4.5)) / span
      stroke += 'M' + pos(pixel) + 'L' + xy(pixel.x + dy * r, pixel.y - dx * r)
    }
    if (!stroke) return
    this.path(stroke, ink, 3)
    this.path(stroke, color, 1.25)
  }
  edges(
    handles: EdgeHandle[],
    area: { left: number; top: number; right: number; bottom: number },
    active?: string,
    hover?: string,
    joined = false,
    blocked = false,
    part?: Part,
  ) {
    const ink = '#062537'
    const hot = blocked ? '#ff8b76' : joined ? '#ffdd8d' : '#83ffe6'
    const chosen = handles.find((h) => h.name === active)
    for (const g of handles) {
      if (active && chosen && chosen !== g) continue
      this.layer()
      const selected = chosen === g || (!chosen && g.name === hover)
      const col = selected ? hot : '#b4f8e9'
      const [a, b] = g.line
      const side = 'M' + pos(a) + 'L' + pos(b)
      if (selected) {
        this.path(side, ink, 5.6)
        this.path(side, col, 3)
      }
      if (Math.hypot(g.base.x - g.knob.x, g.base.y - g.knob.y) > 1) {
        const line = 'M' + pos(g.base) + 'L' + pos(g.knob)
        this.path(line, ink, 3.8)
        this.path(line, col, 1.65)
      }
      if (chosen) {
        const fixed = this.project(g.fixed)
        const link = 'M' + pos(fixed) + 'L' + pos(g.base)
        this.path(link, ink, 3)
        this.path(link, col, 1.25)
        if (part) this.divisions(g, part, fixed, ink, col)
        this.disc(fixed, 5.2, ink, col, 2)
      }
      this.layer()
      // The visible grip is small. Its entire touch footprint is measured
      // in CSS pixels and stays the same as the designer zooms.
      this.disc(g.knob, 22, 'none', 'none', 0)
      this.edgeTags.set(this.layers[this.layers.length - 1], g.name)
      const u = g.outward
      const at = (d: number, s: number) =>
        pos({ x: g.knob.x + d * u.x - s * u.y, y: g.knob.y + d * u.y + s * u.x })
      const grip = 'M' + at(0, -8) + 'L' + at(0, 8)
      this.path(grip, ink, selected ? 20 : 17)
      this.path(grip, col, selected ? 16 : 13)
      let arrows = ''
      for (const sign of [-1, 1]) {
        arrows += 'M' + at(sign * 1.1, -3.6) + 'L' + at(sign * 3.86, 0) + 'L' + at(sign * 1.1, 3.6)
      }
      this.path(arrows, ink, 1.72)
    }
    if (!chosen) return
    this.layer()
    const { knob, value } = chosen
    const width = 86
    // Keep the label above the finger and clear of the measured span.
    const fixed = this.project(chosen.fixed)
    const gap = knob.y > area.top + 74 ? -52 : 52
    const through = (fixed.y - knob.y) * Math.sign(gap) > 25
    const room = area.right - knob.x
    const side = room > 112 && (fixed.x <= knob.x || knob.x - area.left < 112) ? 1 : -1
    const x = Math.max(
      area.left + width / 2 + 3,
      Math.min(area.right - width / 2 - 3, knob.x + (through ? side * 67 : 0)),
    )
    const y = Math.max(area.top + 18, Math.min(area.bottom - 18, knob.y + gap))
    const number = Number(value.toFixed(3))
    const digits = Number(number.toFixed(2)) === number ? 2 : 3
    const label =
      number.toLocaleString(globalThis.document?.documentElement?.lang || 'en', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }) + ' m'
    const plate =
      'M' +
      xy(x - width / 2 + 15, y - 15) +
      'h' +
      (width - 30) +
      'a15 15 0 0 1 0 30h-' +
      (width - 30) +
      'a15 15 0 0 1 0 -30Z'
    this.path(plate, hot, 1.6, ink)
    this.text({ x, y }, label, hot, 14)
  }
  gauge(g: ReturnType<typeof gauge>, blocked: boolean) {
    this.layer()
    const { base, end, drag, vector: v, key } = g
    const mint = blocked ? '#ff8b76' : '#36ead0'
    const ink = '#0b2538'
    const link = 'M' + pos(base) + 'L' + pos(end) + 'L' + pos(drag)
    this.path(link, ink, 5)
    this.path(link, mint, 2.1)
    this.disc(base, 4, mint, ink, 1.8)
    this.disc(end, 3.8, mint, ink, 1.6)
    this.layer()
    this.disc(drag, 23, '#03223754', '#d4fff5', 1, '3 4')
    this.handle = { path: this.layers[this.layers.length - 1], dimension: key }
    this.disc(drag, 16.3, mint, ink, 2.1)
    const at = (d: number, s: number) =>
      pos({ x: drag.x + d * v.x - s * v.y, y: drag.y + d * v.y + s * v.x })
    let path = ''
    if (key === 'yaw') {
      path =
        'M' +
        at(6, 4) +
        'a7 7 0 1 1 ' +
        (v.x * -0.7 + v.y * 9.34) +
        ' ' +
        (v.y * -0.7 - v.x * 9.34) +
        'L' +
        at(0, -5.7) +
        'M' +
        at(5.3, -5.34) +
        'L' +
        at(5.7, -10)
    } else {
      for (const sign of [-1, 1])
        path += 'M' + at(sign * 4, 4.2) + 'L' + at(sign * 9, 0) + 'L' + at(sign * 4, -4.2)
      path += 'M' + at(-9, 0) + 'L' + at(9, 0)
    }
    this.path(path, ink, 2.1)
    if (Math.hypot(base.x - drag.x, base.y - drag.y) > 103)
      this.text(
        { x: (base.x + drag.x) / 2 - v.y * 14, y: (base.y + drag.y) / 2 + v.x * 14 },
        String(+g.value.toFixed(3)) + ' ' + unit(key),
        '#f1fff0',
        14,
      )
  }
  paint(p: Point, stroke: Point[] | undefined, radius: number, erase: boolean, strokeColor?: string) {
    const color = erase ? '#ff8b76' : (strokeColor ?? '#93ffd3')
    this.layer()
    if (stroke?.length) {
      if (strokeColor) {
        const edge = this.project(offset(p, 90, radius))
        const width = 2 * Math.hypot(edge.x - this.project(p).x, edge.y - this.project(p).y)
        this.path(
          'M' + stroke.map((q) => pos(this.project(q))).join('L'),
          color + 'ab',
          Math.min(1024, width),
        )
      }
      this.path('M' + stroke.map((q) => pos(this.project(q))).join('L'), color, 2, 'none', '4 3')
      const stride = Math.max(1, Math.floor(stroke.length / 19))
      for (let i = 0; i < stroke.length; i += stride) this.circle(stroke[i], 3, color)
    }
    const ring = Array.from({ length: 48 }, (_, i) => pos(this.project(offset(p, i * 7.5, radius))))
    this.path('M' + ring.join('L') + 'Z', color, 2.1, color + '26', '5 3')
    this.circle(p, 5, color)
  }
  analysis(lab: Lab) {
    const trace = (line: StudyPoint[], color: string, width: number, dash: string) => {
      const points = line.map((q) => pos(this.project(q)))
      this.path('M' + points.join('L'), color, width, 'none', dash)
    }
    for (const entry of lab.history) trace(entry.track.line, '#f8f6ddab', 2, '3 4')
    const ref = lab.settings.reference
    if (ref) {
      trace(ref.line, '#2c124a99', 5, 'none')
      trace(ref.line, '#e1afff', 2.8, '6 4')
      this.circle(ref.line.at(-1)!, 6, '#e1afff')
    }
    this.layer()
    if (lab.tab === 'map' && lab.sweep) {
      const area = lab.target
      if (area) {
        const ring = Array.from({ length: 64 }, (_, i) =>
          pos(this.project(offset(area.centre, (i * 360) / 64, area.radius))),
        )
        this.path('M' + ring.join('L') + 'Z', '#75ffd3', 2, '#5fffc72e', '4 3')
        this.circle(area.centre, 5, '#76fed1')
      }
      for (const row of lab.sweep.values) {
        const band = category(row, area)
        this.circle(row.end, band === 'hit' ? 4.1 : 3.3, colours[band], '#072637bb', 1.25)
      }
      this.layer()
    }
    const result = lab.result
    if (result) {
      const { line } = result.track
      trace(line, '#041d32d7', 6, 'none')
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1],
          b = line[i]
        this.line(a, b, lab.pending ? '#c2ced2' : a.flying || b.flying ? '#ffcd62' : '#6bffe1', 3)
      }
      this.layer()
      const seen: Pixel[] = []
      let n = 0
      for (const hit of result.clip.events) {
        if (!['bank', 'land', 'lip'].includes(hit.kind)) continue
        n++
        const at = this.project(hit)
        if (seen.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 20) || seen.length >= 20) continue
        seen.push(at)
        const colour = hit.kind === 'bank' ? '#ff9271' : hit.kind === 'land' ? '#ffcb57' : '#eee7c5'
        this.disc(at, 6, colour, '#062435', 1.8)
        this.text({ x: at.x + 11, y: at.y - 10 }, String(n), colour, 13)
      }
      const last = line.at(-1)!
      const color =
        result.clip.outcome === 'sunk'
          ? '#9dffd6'
          : result.clip.outcome === 'stopped'
            ? '#fff5cd'
            : '#ff785f'
      this.circle(last, 7.5, color)
      this.circle(last, 3, '#0e2634', 'none', 0)
    }
    const ball = lab.state?.ball ?? lab.lie.ball
    this.layer()
    this.circle(lab.lie.ball, 5, '#fff8e4')
    this.circle(ball, 12, 'none', '#0f283e', 4)
    this.circle(ball, 12, 'none', '#fffcdf', 2)
    if (!lab.cursor) {
      const end = offset(lab.lie.ball, lab.shot.yaw, 1.09)
      this.circle(end, 3.8, '#fffae6')
    }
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
  stamp(parts: Part[], at: Pixel, degrees: number) {
    // One perimeter for a kit. Drawing the footprint of every tree and
    // flower would obscure the very model being placed.
    const corners = parts.flatMap((p) => {
      const r = reach(p)
      const m = middle(p)
      return [
        offset(m, p.yaw, -r, -r),
        offset(m, p.yaw, r, r),
        offset(m, p.yaw, r, -r),
        offset(m, p.yaw, -r, r),
      ].map(this.project)
    })
    const xs = corners.map((p) => p.x),
      ys = corners.map((p) => p.y)
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys)
    if (corners.length) {
      for (const x of [x0, x1])
        for (const y of [y0, y1]) {
          const marker = 'M' + xy(x, y + (y === y0 ? 10 : -10)) + 'V' + y + 'h' + (x === x0 ? 10 : -10)
          this.path(marker, '#003047', 4)
          this.path(marker, '#79ffdc', 2)
        }
    }
    this.cursor(at)
    this.text({ x: at.x, y: at.y - 28 }, degrees + '°', '#e0fff8', 13)
  }
  position(part: Part, cursor: Pixel) {
    const s = (v: number) => String(+v.toFixed(2))
    this.text(
      { x: cursor.x, y: cursor.y - 29 },
      'X ' + s(part.x) + '   Z ' + s(part.z) + '  ·  ' + s(part.yaw) + '°',
      '#dffffc',
      12,
    )
  }
  cursor({ x, y }: Pixel) {
    this.path(`M${xy(x - 9, y)}h18M${xy(x, y - 9)}v18`, '#ffffffec', 1.7)
  }
  /** Cut the actual faces into horizontal contours. On screen, close
   * lines mean a steeper climb and gaps mean an area is flat. */
  slopes(c: Course, id?: string, base = 0, includeZero = false) {
    for (const f of c.faces) {
      if (f.roof || (id && f.owner.id !== id)) continue
      const tri = [f.a, f.b, f.c]
      const min = Math.min(f.a.y, f.b.y, f.c.y)
      const max = Math.max(f.a.y, f.b.y, f.c.y)
      if (max - min < 0.00001) continue
      const step = Math.max(1, Math.ceil((max - min) / 0.6))
      for (let j = Math.floor((min - base) * 20) + 1; j <= (max - base) * 20; j += step) {
        if (!j && !includeZero) continue
        const height = base + j * 0.05
        const hit: Point[] = []
        for (let i = 0; i < 3; i++) {
          const a = tri[i],
            b = tri[(i + 1) % 3]
          if (a.y < height === b.y < height) continue
          hit.push(blend(a, b, (height - a.y) / (b.y - a.y)))
        }
        if (hit.length === 2)
          this.line(hit[0], hit[1], j > 0 ? '#ffe590ad' : '#86f4ffcd', j % 2 ? 1 : 1.75)
      }
    }
  }
  survey(s: Survey, orbit: boolean) {
    if (s.inView) return
    const [a, b] = s.pins,
      ink = '#05253d',
      mint = '#78ffdf',
      gold = '#ffd46b'
    if (s.lines && !orbit) {
      // The exact section remains available for huge imported meshes.
      // Bound the SVG work for contours while zooming.
      if (s.course.faces.length <= 8000) this.slopes(s.course, undefined, 0, true)
      for (const { p, end, grade } of s.fall) {
        const at = this.project(p),
          to = this.project(end)
        const dx = to.x - at.x,
          dy = to.y - at.y,
          d = Math.hypot(dx, dy)
        if (d < 2.1) continue
        const reach = Math.min(14, Math.max(3, d)),
          wing = Math.min(4, reach * 0.52)
        const x = at.x + (dx / d) * reach,
          y = at.y + (dy / d) * reach
        const tip = (side: number) =>
          xy(x + ((-1.3 * dx + side * dy) * wing) / d, y + ((-1.3 * dy - side * dx) * wing) / d)
        const path = 'M' + pos(at) + 'L' + xy(x, y) + 'M' + tip(-1) + 'L' + xy(x, y) + 'L' + tip(1)
        this.path(path, '#03192585', 3.65)
        this.path(path, grade > 0.24 ? '#ff966b' : grade > 0.08 ? '#ffdd88' : '#ddfff4', 1.64)
      }
    }
    this.layer()
    this.path('M' + pos(this.project(a)) + 'L' + pos(this.project(b)), ink, 4)
    this.path('M' + pos(this.project(a)) + 'L' + pos(this.project(b)), '#f9ffff', 1.6, 'none', '5 4')
    for (const [lo, hi] of s.cut.gaps) this.line(blend(a, b, lo), blend(a, b, hi), '#ffa072', 4)
    if (orbit)
      for (const q of s.cut.slices) {
        const p = blend(a, b, q.start),
          r = blend(a, b, q.end)
        p.y = q.y0
        r.y = q.y1
        this.line(p, r, q.roof ? '#9bd4ff' : mint, 2.4)
      }
    this.layer()
    if (s.progress > 0.001 && s.progress < 0.999) {
      const meter = s.at
      const base = blend(a, b, s.progress)
      if (orbit) this.line(base, meter.p, '#ffe2ac', 2)
      this.circle(meter.p, 7, meter.floor ? 'white' : '#ff9673', ink, 3)
    }
    for (const i of [0, 1] as const) {
      const at = this.project(s.pins[i])
      const colour = i === 0 ? mint : gold
      const active = i === s.active
      if (active) this.disc(at, 20, 'none', ink, 4)
      this.disc(at, active ? 19 : 15, ink, colour, active ? 3 : 2)
      this.text(at, i === 0 ? 'A' : 'B', colour, 14)
    }
  }
  sculpt(pad: Sculpt, c: Course, hover?: Point) {
    const s = pad.data
    const warn = pad.plan.problem && s.nodes.length >= 3
    const mint = warn ? '#ff8c76' : '#8cfae7'
    const ink = '#0b263e'
    const gold = '#ffd673'
    const pins = (pad.trace ?? s.nodes).map((q) => pad.at(q))
    const path = (p: Point[]) => 'M' + p.map((v) => pos(this.project(v))).join('L')
    if (pad.trace && pins.length) {
      this.path(path(pins), mint, 3)
      if (pins.length >= 3) this.path(path([pins.at(-1)!, pins[0]]), mint, 1.34, 'none', '4 3')
      return
    }
    const model = pad.plan.part
    if (model && s.kind === 'island' && !pad.dragging && pad.mode === 'earth') {
      const land = islands(c).find((f) => f.p.id === model.id)
      if (land) {
        const { sections } = isolines(land)
        for (const [a, b] of sections) this.line(a, b, a.y > pad.y ? '#ffeb9bde' : '#96dce5a1', 1.14)
      }
    }
    if (model && s.kind === 'contour' && !pad.dragging) this.slopes(c, model.id, pad.y)
    if (pins.length >= 3)
      this.path(path(pins) + 'Z', mint, 1.2, warn ? '#ff76563c' : pad.dragging ? '#83fce42c' : 'none')
    if (s.kind === 'contour' && pins.length > 1) {
      for (const [i, p] of pins.entries()) {
        const next = pins[(i + 1) % pins.length]
        const d = path([p, next])
        const selected = s.active === i && pad.mode === 'rail'
        if (s.nodes[i].rail) {
          this.path(d, ink, selected ? 8 : 4)
          this.path(d, selected ? gold : mint, selected ? 4 : 2)
        } else this.path(d, selected ? gold : '#fdfaf2', selected ? 4 : 2, 'none', '5 6')
        if (selected) {
          const a = this.project(p),
            b = this.project(next)
          this.text(
            { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 12 },
            distance(next, p).toFixed(2) + ' m',
            gold,
            12,
          )
        }
      }
    }
    this.layer()
    if (pad.mode === 'rim' && hover && pins.length && s.active >= 0) {
      const a = pins[s.active],
        b = pins[(s.active + 1) % pins.length]
      this.path(path([a, hover, b]), gold, 1.4, 'none', '5 6')
      this.circle(hover, 5, gold)
    }
    if (pad.mode !== 'earth') {
      for (const [i, p] of pins.entries()) {
        const active = i === s.active
        const label = active || pins.length <= 13
        this.circle(p, label ? 11 : 4, ink, active ? gold : mint, 2)
        if (label) this.text(this.project(p), String(i + 1), active ? gold : mint, 12)
      }
    } else {
      const ring = (p: Point, r: number, col: string, active: boolean) => {
        const poly = Array.from({ length: 48 }, (_, k) => offset(p, k * 7.5, r))
        this.path(path(poly) + 'Z', col, active ? 2 : 1, active ? col + '1d' : 'none', '4 4')
        this.circle(p, active ? 13 : 7, ink, col, 2)
      }
      for (const [i, m] of s.peaks.entries()) {
        const actual = model?.mounds?.[i]
        const w = model && actual ? effectiveMound(model, actual) : m
        const p = pad.at(m)
        const col = i === s.peak ? gold : mint
        ring(p, w.radius, col, i === s.peak)
        const at = this.project(p)
        this.text(at, w.height > 0 ? '+' : '−', col, 14)
        this.text(
          { ...at, y: at.y + 25 },
          (w.height > 0 ? '+' : '') + w.height.toFixed(2) + ' m',
          col,
          12,
        )
      }
      if (hover) ring(hover, pad.radius, '#e1fff5', false)
    }
  }
  suggestions(targets: readonly Point[], from: number) {
    if (from >= targets.length) return
    this.layer()
    for (let i = from; i < targets.length; i++) {
      const at = this.project(targets[i])
      const next = i === from
      if (i + 1 < targets.length)
        this.path(
          'M' + pos(at) + 'L' + pos(this.project(targets[i + 1])),
          '#f9fff9be',
          2,
          'none',
          '4 7',
        )
      this.disc(
        at,
        next ? 22 : 15,
        next ? '#113944f7' : '#072334a0',
        next ? '#fee48d' : '#cffae6',
        next ? 3 : 1.75,
        next ? 'none' : '3 4',
      )
      this.text(at, String(i + 1), next ? '#ffe09b' : '#cffae6', next ? 18 : 14)
    }
  }
  route(sketch: Sketch, hover?: Point, snap = true) {
    const { pins, active, options, join, target } = sketch.data,
      plan = sketch.plan
    const warn = plan.problem && pins.length > 1
    const color = warn ? '#ff8b71' : '#83fce4'
    const fill = {
      felt: '#31986ced',
      wood: '#b67a46ed',
      stone: '#929aaced',
      sand: '#e5bb7eed',
      rough: '#688b3aed',
    }[options.surface]
    const path = (points: Point[]) => 'M' + points.map((q) => pos(this.project(q))).join('L')
    const ink = sketch.stroke?.path
    if (ink && ink.length > 1) {
      const start = ink[0],
        end = ink.at(-1)!
      const radius = this.project(offset(start, 90, options.width * 0.5)).x - this.project(start).x
      const d = path(ink)
      this.path(d, '#36907392', Math.max(3, 2 * Math.abs(radius)))
      this.path(d, '#efffd9', 2.4, 'none', '4 4')
      this.circle(start, 8.5, '#fffbe3', '#103845', 2)
      this.circle(end, 9.5, '#ff836e', '#ffefd2', 2)
      return
    }
    const outline = (points: Point[], w = 2.4) =>
      this.path(
        path(points),
        options.rails ? '#ffe9b9' : color,
        w,
        'none',
        options.rails ? 'none' : '6 5',
      )
    for (const p of plan.pieces) {
      if (!isTrack(p)) continue
      if (p.kind === 'green') {
        const total = p.turn!,
          arc = Array.from({ length: 53 }, (_, i) =>
            offset(p, p.yaw + total * (i / 52 - 0.5), p.width! / 2),
          )
        this.path(path(arc) + 'Z', 'none', 0, fill)
        outline(arc)
      } else {
        const track = routeSections(p),
          n = track.length - 1
        const left = track.map((q) => q.left),
          right = track.map((q) => q.right)
        this.path(path([...left, ...right.slice().reverse()]) + 'Z', 'none', 0, fill)
        outline(left)
        outline(right)
        if (p.walls! & 4) outline([left[0], right[0]])
        if (p.walls! & 8) outline([left[n], right[n]])
        this.path(path(track.map((q) => q.center)), '#fffbe1ad', 1.25, 'none', '4 6')
      }
    }
    const raw = sketch.data.ink
    if (raw && (sketch.compare || raw.issue)) {
      const trace = path([...raw.source])
      this.path(trace, '#082c37bd', 4.4)
      this.path(trace, '#ffdc63', 1.8)
    }
    this.layer()
    if (snap && !sketch.redraw)
      for (const p of sketch.ports) {
        const at = this.project(p)
        this.line(p, offset(p, p.yaw, 0.66), '#b6fff1', 2)
        this.circle(p, 11, '#0f7065', '#89ffe3', 1.8)
        if (sketch.sockets.length <= 24)
          this.text(at, String(sketch.sockets.indexOf(p) + 1), '#f1fffa', 11)
      }
    if (join && pins.length === 1) this.line(join, offset(join, join.yaw, 5), '#81f1df', 1.5)
    if (pins.length > 1 && (!target || warn))
      this.path(path(pins), warn ? color : '#d2ffedd9', warn ? 2.3 : 1.2, 'none', '4 4')
    const end = target ? pins[Math.min(active, pins.length - 2)] : pins.at(-1)
    if (hover && (!end || distance(end, hover) > 0.23)) {
      if (end)
        this.path(
          path(target ? [end, hover, pins[Math.min(active + 1, pins.length - 1)]] : [end, hover]),
          '#dbfdf4d4',
          1.6,
          'none',
          '4 5',
        )
      this.circle(hover, 5, '#173342bb', '#f4fcff', 1.6)
    }
    if (!target)
      for (let i = 1; i < pins.length; i++) {
        const a = this.project(pins[i - 1]),
          b = this.project(pins[i])
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (d < 93) continue
        this.text(
          {
            x: (a.x + b.x) * 0.5 + ((a.y - b.y) * 15) / d,
            y: (a.y + b.y) * 0.5 - ((a.x - b.x) * 15) / d,
          },
          distance(pins[i - 1], pins[i]).toFixed(1) + ' m',
          '#fffbea',
          11,
        )
      }
    this.layer()
    // Show an uncluttered trace when the inspector opens on a phone.
    // The full-size hit area and point picker remain available at any zoom.
    const markers = pins.map((q) => this.project(q))
    for (const [i, at] of markers.entries()) {
      const accent = warn && plan.at === i ? '#ff8b71' : i === active ? '#ffcf72' : '#a7fff5'
      const dense =
        i !== active &&
        markers.some((q, j) => i !== j && Math.hypot(q.x - at.x, q.y - at.y) < (j === active ? 31 : 25))
      const dot = dense || (sketch.compare && i !== active && i > 0 && i !== pins.length - 1)
      if (dot) this.text(at, '●', accent, 11)
      else {
        if (i === active) this.disc(at, 17, '#102d4366', accent, 1.8)
        this.disc(at, 11, '#0d2b3f', accent, 1.8)
        this.text(at, String(i + 1), accent, 12)
      }
      if (options.complete && i === pins.length - 1 && i > 0) {
        this.path('M' + xy(at.x, at.y - 11) + 'v-21h1l15 5-14 5v11Z', '#042032', 1, '#ff7254')
      }
    }
  }
  rect(a: Pixel, b: Pixel) {
    const path = 'M' + pos(a) + 'H' + b.x + 'V' + b.y + 'H' + a.x + 'Z'
    this.path(path, '#85ffdf', 1.8, '#49e5ac29', '5 4')
  }
  group(c: Course, parts: Part[], color: string) {
    this.layer()
    const ids = new Set(parts.map((p) => p.id))
    for (const f of c.faces)
      if (ids.has(f.owner.id) && !f.roof && f.owner.kind !== 'contour') {
        this.path(
          'M' + [f.a, f.b, f.c].map((q) => pos(this.project(q))).join('L') + 'Z',
          'none',
          0,
          color + '39',
        )
      }
    for (const w of c.walls) if (ids.has(w.owner.id)) this.line(w.a, w.b, color, 2.4)
    for (const p of parts) {
      if (!isTrack(p) || p.kind === 'contour') this.outline(c, p, color, true)
      this.circle(middle(p), 5.5, color, '#0c2942', 1.6)
    }
  }
  outline(c: Course, p: Part, accent: string, batch = false) {
    if (!batch) this.layer()
    const fill = (points: Point[]) => {
      this.path('M' + points.map((q) => pos(this.project(q))).join('L') + 'Z', 'none', 0, accent + '4d')
    }
    if (p.kind === 'contour' && p.id !== 'cursor') fill(outline(p))
    else if (!batch) for (const f of c.faces) if (f.owner.id === p.id && !f.roof) fill([f.a, f.b, f.c])
    if (p.kind === 'island') fill(outline(p))
    if (isPatch(p)) fill(patchCorners(p))
    if (!batch) for (const w of c.walls) if (w.owner.id === p.id) this.line(w.a, w.b, accent, 3)
    if (p.id === 'cursor' && isTrack(p)) {
      if (p.kind === 'contour') fill(outline(p))
      else if (p.kind === 'green')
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
      else if (!['tee', 'cup', 'sand', 'water', 'inlay', 'island'].includes(p.kind)) {
        const ring = Array.from({ length: 32 }, (_, i) => offset(p, (i * 360) / 32, r))
        for (let i = 0; i < 32; i++) this.line(ring[i], ring[(i + 1) % 32], accent, 1.8)
        this.line(p, offset(p, p.yaw, r), accent, 2)
      }
    }
  }
}
