import { useState } from 'react'
import { MAX_PARTS } from '../course/format'
import { clamp, isTrack, normalAngle, point, surfaces, trims, type Part } from '../course/model'
import { isMovingTool } from '../course/obstacles'
import { objectTints } from '../course/objects'
import { uniqueMarker } from '../editor/draft'
import { pivot } from '../editor/selection'
import { nameOf, toolOf } from '../editor/palette'
import type { Game } from '../game'
import { BaseControls } from './BaseControls'
import { Icon } from './Icon'
import { NumberField, PaintField, SelectField } from './Fields'
import { PiecePreview } from './PiecePreview'
import { SaveSet } from './BuildSets'

function GroupArray({ g }: { g: Game }) {
  const d = g.studio!.d,
    b = g.lang.selection
  const [values, set] = useState({ copies: 3, x: 0, z: -1.5, y: 0, yaw: 0 })
  const [error, warn] = useState(false)
  const { copies, x, y, z, yaw } = values
  const n = d.group.filter((p) => !uniqueMarker(p.kind)).length
  const full = n * copies + d.hole.parts.length > MAX_PARTS
  const field = (
    key: keyof typeof values,
    name: string,
    min: number,
    max: number,
    step: number,
    unit = 'm',
  ) => (
    <NumberField
      name={name}
      value={values[key]}
      min={min}
      max={max}
      step={step}
      unit={unit}
      change={(v) => {
        warn(false)
        set({ ...values, [key]: key === 'copies' ? Math.round(v) : v })
      }}
    />
  )
  if (!n) return null
  return (
    <details className="array-controls">
      <summary>
        <Icon name="copy" size={16} />
        {b.repeat}
        <Icon name="down" size={16} />
      </summary>
      {field('copies', b.copies, 1, 32, 1, '')}
      {field('x', b.step + ' X', -40, 40, 0.25)}
      {field('z', b.step + ' Z', -40, 40, 0.25)}
      {field('y', b.step + ' Y', -8, 8, 0.1)}
      {field('yaw', b.turn, -180, 180, 5, '°')}
      {d.group.length !== n && <small>{b.markers}</small>}
      {(full || error) && <p role="alert">{full ? b.max : b.noRoom}</p>}
      <button
        className="secondary"
        disabled={full || !(x || y || z || yaw)}
        onClick={() => {
          if (!d.copies(copies, point(x, y, z), yaw)) warn(true)
        }}
      >
        {b.add} · {copies * n}
      </button>
    </details>
  )
}
export function SetActions({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.selection
  return (
    <>
      <button className="secondary expand-selection" aria-pressed={s.marquee} onClick={() => s.multi()}>
        <Icon name="multi" size={18} />
        {b.multi}
      </button>
      <SaveSet g={g} />
      <GroupArray key={d.ids.join('/')} g={g} />
    </>
  )
}

export function GroupInspector({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.selection
  const parts = d.group
  const [error, warn] = useState(false)
  const [angle, turn] = useState(15)
  const centre = pivot(parts)
  const field = (key: 'x' | 'y' | 'z', name: string) => (
    <NumberField
      name={name}
      value={centre[key]}
      min={key === 'y' ? -8 : -80}
      max={key === 'y' ? 24 : 80}
      step={0.1}
      unit="m"
      change={(v) => {
        const n = v - centre[key]
        warn(!d.translate(key === 'x' ? n : 0, key === 'z' ? n : 0, key === 'y' ? n : 0))
      }}
    />
  )
  const tracks = parts.filter(isTrack),
    props = parts.filter((p) => p.kind === 'decor')
  const movable = parts.filter((p) => isMovingTool(p.kind))
  const n = parts.filter((p) => !uniqueMarker(p.kind)).length
  const adjust = (test: (p: Part) => boolean, patch: Partial<Part>) =>
    d.changeGroup((p) => (test(p) ? { ...p, ...patch } : p))
  const resize = (factor: number) =>
    d.changeGroup((p) =>
      p.kind === 'decor' ? { ...p, height: clamp((p.height ?? 3) * factor, 0.04, 12) } : p,
    )
  const tint = props.filter((p) => p.decor && objectTints[p.decor])
  const shift = (axis: 'x' | 'y' | 'z', space = false) => {
    const label = (space ? b.spacing : b.align) + ' ' + axis.toUpperCase()
    return (
      <button
        aria-label={label}
        title={label}
        disabled={space && parts.length < 3}
        onClick={() => warn(!d.align(axis, space))}
      >
        <Icon name={space ? 'spread' : 'line'} size={17} />
        {axis.toUpperCase()}
      </button>
    )
  }
  return (
    <>
      <div className="group-summary">
        <span>
          {parts.length} {b.selected}
        </span>
        <button title={b.clear} aria-label={b.clear} onClick={() => d.select()}>
          <Icon name="close" size={17} />
        </button>
      </div>
      <div className="piece-actions">
        <button title={t.rotate} aria-label={t.rotate} onClick={() => d.rotate(angle)}>
          <Icon name="refresh" />
        </button>
        <button title={t.mirror} aria-label={t.mirror} onClick={() => d.mirror()}>
          <Icon name="mirror" />
        </button>
        <button
          title={t.duplicate}
          aria-label={t.duplicate}
          onClick={() => d.duplicate()}
          disabled={!n || d.hole.parts.length + n > MAX_PARTS}
        >
          <Icon name="copy" />
        </button>
        <button title={t.remove} aria-label={t.remove} onClick={() => d.remove()}>
          <Icon name="trash" />
        </button>
      </div>
      <SetActions g={g} />
      {error && <p role="alert">{b.noRoom}</p>}
      <h3>{b.position}</h3>
      {field('x', 'X')}
      {field('z', 'Z')}
      {field('y', t.elevation)}
      <NumberField
        name={t.rotate}
        value={angle}
        min={-180}
        max={180}
        step={15}
        unit="°"
        change={turn}
      />
      <button className="secondary" onClick={() => d.rotate(angle)}>
        {t.rotate} · {angle}°
      </button>
      {!!tracks.length && (
        <>
          <h3>
            {t.trackParts} · {tracks.length}
          </h3>
          <SelectField
            name={t.surface}
            options={['', ...surfaces]}
            labels={['—', ...t.surfaces]}
            value={
              tracks.every((p) => (p.surface ?? 'felt') === (tracks[0].surface ?? 'felt'))
                ? (tracks[0].surface ?? 'felt')
                : ''
            }
            change={(surface) => {
              if (surface) adjust(isTrack, { surface })
            }}
          />
          <SelectField
            name={t.material}
            options={['', ...trims]}
            labels={[t.inherit, ...t.trims]}
            value={tracks.every((p) => p.trim === tracks[0].trim) ? (tracks[0].trim ?? '') : ''}
            change={(trim) => adjust(isTrack, { trim: trim || undefined })}
          />
          <PaintField
            name={t.shade}
            value={tracks[0].color ?? d.hole.conditions.turf}
            change={(color) => adjust(isTrack, { color })}
          />
          <button className="secondary" onClick={() => adjust(isTrack, { color: undefined })}>
            {t.inherit}
          </button>
        </>
      )}
      {!!props.length && (
        <>
          <h3>
            {b.scale} · {props.length}
          </h3>
          <div className="group-row">
            <button onClick={() => resize(1 / 1.1)} aria-label={b.shrink}>
              <Icon name="minus" size={17} />
              ÷1.1
            </button>
            <button onClick={() => resize(1.1)} aria-label={b.grow}>
              <Icon name="plus" size={17} />
              ×1.1
            </button>
          </div>
          <BaseControls g={g} props={props} />
          {tint.length > 0 && (
            <PaintField
              name={t.accentColor}
              value={tint[0].color ?? objectTints[tint[0].decor!]!}
              change={(color) => adjust((p) => tint.includes(p), { color })}
            />
          )}
        </>
      )}
      {!!movable.length && (
        <>
          <h3>
            {t.obstacleParts} · {movable.length}
          </h3>
          <button type="button" className="timing-trigger" onClick={() => g.studio!.startTiming()}>
            <Icon name="clock" size={18} />
            {t.timing.title}
          </button>
          <NumberField
            name={t.speed}
            min={-240}
            max={240}
            step={5}
            unit="°/s"
            value={movable[0].speed ?? 0}
            change={(speed) => adjust((p) => isMovingTool(p.kind), { speed })}
          />
          {movable.length > 1 && (
            <button
              className="secondary"
              onClick={() => {
                d.changeGroup((p) =>
                  isMovingTool(p.kind)
                    ? { ...p, phase: normalAngle((movable.indexOf(p) * 360) / movable.length) }
                    : p,
                )
              }}
            >
              {b.phase}
            </button>
          )}
        </>
      )}
      {!tracks.length && (
        <>
          <h3>{b.align}</h3>
          <div className="group-row">
            {shift('x')}
            {shift('z')}
            {shift('y')}
          </div>
          {parts.length > 2 && (
            <>
              <h3>{b.spacing}</h3>
              <div className="group-row">
                {shift('x', true)}
                {shift('z', true)}
              </div>
            </>
          )}
        </>
      )}
      <h3>
        {t.parts} · {parts.length}
      </h3>
      <div className="chosen-grid">
        {parts.map((p, i) => (
          <button
            key={p.id}
            onClick={() => d.select(p.id)}
            aria-label={t.edit + ' ' + nameOf(t, toolOf(p)) + ' ' + (i + 1)}
          >
            <PiecePreview tool={toolOf(p)} />
          </button>
        ))}
      </div>
    </>
  )
}
