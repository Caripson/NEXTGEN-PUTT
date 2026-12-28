import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp } from '../course/model'
import type { Lab } from '../editor/lab'
import {
  category,
  cells,
  colours,
  intervals,
  planes,
  report,
  side,
  tally,
  type Band,
  type Plane,
  type Scale,
} from '../editor/spread'
import type { Language } from '../lang/en'
import type { Shot } from '../simulation/physics'
import { HZ } from '../simulation/world'
import { downloadFile } from '../storage/courses'
import { NumberField } from './Fields'
import { Icon } from './Icon'
import './shotMap.css'

const format = (s: Shot, k: keyof Shot) =>
  k === 'power'
    ? +(s.power * 100).toFixed(2) + '%'
    : k === 'yaw'
      ? +s.yaw.toFixed(2) + '°'
      : +(s.tick / HZ).toFixed(3) + ' s'
const coords = (i: number) => [i % side, Math.floor(i / side)]
function Grid({ l, t }: { l: Lab; t: Language }) {
  const m = l.sweep!
  const surface = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    // Keep the new grid reachable after changing scale low in the drawer.
    surface.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [m])
  const { commands, anchor, horizontal: x, vertical: y } = m.grid
  const b = t.map,
    i = m.selected
  const [col, row] = coords(i)
  const [a, b0] = coords(anchor)
  const text = (n: number) => format(commands[n], x) + ' · ' + format(commands[n], y)
  const select = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const at = (d: number, s: number) => clamp(Math.floor((d * side) / s), 0, side - 1)
    const n = at(e.clientY - rect.top, rect.height) * side + at(e.clientX - rect.left, rect.width)
    if (i !== n) l.select(n)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case 'Home':
        l.select(anchor)
        break
      case 'End':
        l.select(cells - 1)
        break
      case 'ArrowLeft':
        l.select(col === 0 ? i : i - 1)
        break
      case 'ArrowRight':
        l.select(col === 8 ? i : i + 1)
        break
      case 'ArrowDown':
        l.select(row === 8 ? i : i + side)
        break
      case 'ArrowUp':
        l.select(row === 0 ? i : i - side)
        break
      default:
        return
    }
    e.stopPropagation()
    e.preventDefault()
  }
  const active = m.values[i]
  const band = active && category(active, l.target)
  return (
    <>
      <div className="spread-now">
        <b>{text(i)}</b>
        {band ? (
          <span style={{ color: colours[band] }}>
            {l.target && band === 'hit' ? b.inside : b[band]}
          </span>
        ) : (
          <span>
            {m.values.length} / {cells}
          </span>
        )}
      </div>
      <div className="spread-axis">
        <div className="spread-v">
          <span>{format(commands[0], y)}</span>
          <span>{format(commands[40], y)}</span>
          <span>{format(commands[80], y)}</span>
        </div>
        <div
          ref={surface}
          className="spread-grid"
          tabIndex={0}
          role="slider"
          aria-label={b.pad}
          aria-description={b.keys}
          aria-valuenow={i + 1}
          aria-valuemin={1}
          aria-valuemax={cells}
          aria-valuetext={
            b[m.grid.plane] +
            ' · ' +
            text(i) +
            (band ? ' · ' + (band === 'hit' && l.target ? b.inside : b[band]) : '')
          }
          onKeyDown={key}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.currentTarget.setPointerCapture(e.pointerId)
            e.currentTarget.focus({ preventScroll: true })
            select(e)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) select(e)
          }}
        >
          <svg viewBox="0 0 270 216" preserveAspectRatio="none" aria-hidden="true">
            {commands.map((_, j) => {
              const [u, v] = coords(j),
                p = m.values[j]
              const q = p && category(p, l.target)
              return (
                <g key={j} transform={`translate(${u * 30},${v * 24})`} data-band={q}>
                  <rect
                    x={1.5}
                    y={1.5}
                    rx={4.5}
                    width={27}
                    height={21}
                    fill={q ? colours[q] : '#253f53'}
                  />
                  {q === 'hit' && (
                    <path d="M9 12l4 4 8-8" stroke="#094954" strokeWidth="2.6" fill="none" />
                  )}
                  {q === 'water' && (
                    <path d="M7 12q4-5 8 0t8 0" stroke="#722836" strokeWidth="2.1" fill="none" />
                  )}
                  {q === 'near' && <path d="M10 12h10" stroke="#72421f" strokeWidth="2.4" />}
                  {q === 'fault' && (
                    <path d="M10 7l10 10M20 7L10 17" stroke="#542875" strokeWidth="2.2" />
                  )}
                </g>
              )
            })}
            <circle
              r="3.1"
              cx={a * 30 + 6.6}
              cy={b0 * 24 + 6.2}
              fill="white"
              stroke="#092639"
              strokeWidth="1.5"
            />
            {[5.2, 2.4].map((w) => (
              <rect
                key={w}
                x={col * 30 + 2}
                y={row * 24 + 2}
                width={26}
                height={20}
                rx={5}
                fill="none"
                strokeWidth={w}
                stroke={w > 4 ? '#0c2937' : '#ffffff'}
              />
            ))}
          </svg>
        </div>
        <div className="spread-h">
          <span>{format(commands[0], x)}</span>
          <span>{format(commands[40], x)}</span>
          <span>{format(commands[80], x)}</span>
        </div>
      </div>
    </>
  )
}

export function ShotMap({ l, t }: { l: Lab; t: Language }) {
  const m = l.sweep!
  const b = t.map,
    { plane, scale, anchor } = m.grid
  const area = l.target
  const counts = tally(m.values, area)
  const bands = (['hit', 'near', 'safe', 'water', 'fault'] as const).filter(
    (k) => k !== 'fault' || counts.fault,
  )
  const save = () =>
    downloadFile(
      'shot-map.csv',
      new Blob([report(m.batch, m.values, area)], { type: 'text/csv;charset=utf-8' }),
    )
  const swatch = (k: Band) => (
    <span key={k}>
      <i style={{ background: colours[k] }} />
      {k === 'hit' && area ? b.inside : b[k]}
      <b>{counts[k]}</b>
    </span>
  )
  return (
    <section className="spread" aria-busy={!m.complete && !m.failed}>
      <div className="spread-summary">
        <select
          aria-label={b.axes}
          value={plane}
          onChange={(e) => l.scan(e.currentTarget.value as Plane)}
        >
          {Object.keys(planes).map((k) => (
            <option key={k} value={k}>
              {b[k as Plane]}
            </option>
          ))}
        </select>
        <strong aria-label={b.summary} title={b.summary}>
          {m.complete ? counts.hit : m.values.length} / {cells}
        </strong>
      </div>
      <Grid l={l} t={t} />
      <div className="spread-key">{bands.map(swatch)}</div>
      {m.failed && <p role="alert">{t.lab.error}</p>}
      <div className="spread-scale" role="group" aria-label={b.scale}>
        {Object.keys(intervals).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === scale}
            onClick={() => l.scan(plane, k as Scale)}
          >
            {b[k as Scale]}
          </button>
        ))}
      </div>
      <div className="spread-buttons">
        <button
          type="button"
          title={b.original}
          aria-label={b.original}
          disabled={m.selected === anchor}
          onClick={() => l.select(anchor)}
        >
          <Icon name="back" size={18} />
        </button>
        <button type="button" onClick={() => l.scan()} disabled={!m.failed && m.selected === anchor}>
          <Icon name="focus" size={16} />
          {b.centre}
        </button>
        <button type="button" aria-label={b.save} title={b.save} onClick={save} disabled={!m.complete}>
          <Icon name="download" size={16} />
          CSV
        </button>
      </div>
      {area && (
        <>
          <NumberField
            name={b.radius}
            unit="m"
            min={0.1}
            max={5}
            value={area.radius}
            change={(r) => l.zone(area.centre, r)}
          />
          <button type="button" className="spread-cup" onClick={() => l.zone()}>
            <Icon name="flag" size={17} />
            {b.cup}
          </button>
        </>
      )}
      {l.outside && <p role="alert">{b.invalid}</p>}
      <p>
        {b.guide} {b.zone}
      </p>
    </section>
  )
}
