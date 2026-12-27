import { strokeCount } from '../lang/counts'
import type { Game } from '../game'
import type { Kind, Part } from '../course/model'
import {
  END,
  LEFT,
  RIGHT,
  START,
  isArc,
  isTrack,
  kinds,
  places,
  scenery,
  surfaces,
  trims,
} from '../course/model'
import { normalize } from '../course/geometry'
import { MAX_PARTS } from '../course/format'
import { cities } from '../course/catalog'
import { uniqueMarker } from '../editor/draft'
import { Icon } from './Icon'
import { NumberField, PaintField, SelectField } from './Fields'
import { Switch } from './Settings'
import { PartArt } from './PartArt'
export const labelOf = (g: Game, k: Kind) => g.lang.partNames[kinds.indexOf(k)]
export function Palette({ g }: { g: Game }) {
  const studio = g.studio!,
    t = g.lang
  const max = studio.d.hole.parts.length >= MAX_PARTS
  return (
    <div className="palette">
      {max && <p>{t.courseLimit}</p>}
      {(
        [
          [t.trackParts, kinds.slice(0, 12)],
          [t.obstacleParts, kinds.slice(12, 17)],
          [t.details, kinds.slice(17)],
        ] as [string, Kind[]][]
      ).map(([label, group]) => (
        <section key={label}>
          <h3>{label}</h3>
          <div className="pieces">
            {group.map((kind) => (
              <button
                key={kind}
                aria-label={labelOf(g, kind)}
                draggable
                disabled={max && !uniqueMarker(kind)}
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-putt', kind)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                className="part-btn"
                aria-pressed={studio.tool === kind}
                onClick={() => studio.selectTool(kind)}
              >
                <PartArt kind={kind} />
                <span>{labelOf(g, kind)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
function Properties({ g }: { g: Game }) {
  const t = g.lang,
    d = g.studio!.d,
    selected = d.selected
  if (!selected)
    return (
      <div className="prop-help">
        <Icon name="cursor" size={31} />
        <p>{t.selectPart}</p>
        <p>{t.socketHelp}</p>
      </div>
    )
  const p = normalize(selected)
  const k = p.kind
  const track = isTrack(p)
  const field = (
    key: keyof Part,
    name: string,
    min: number,
    max: number,
    step = 0.1,
    unit = 'm',
    fallback = 0,
  ) => (
    <NumberField
      name={name}
      value={(p[key] as number) ?? fallback}
      min={min}
      max={max}
      step={step}
      unit={unit}
      change={(v) => d.edit({ [key]: v })}
    />
  )
  return (
    <>
      <div className="piece-title">
        <PartArt kind={k} />
        <b>{labelOf(g, k)}</b>
      </div>
      <div className="piece-actions">
        <button title={t.rotate} aria-label={t.rotate} onClick={() => d.rotate()}>
          <Icon name="refresh" />
        </button>
        <button title={t.mirror} aria-label={t.mirror} onClick={() => d.mirror()}>
          <Icon name="mirror" />
        </button>
        <button
          title={t.duplicate}
          aria-label={t.duplicate}
          onClick={() => d.duplicate()}
          disabled={uniqueMarker(k) || d.hole.parts.length >= MAX_PARTS}
        >
          <Icon name="copy" />
        </button>
        <button title={t.remove} aria-label={t.remove} onClick={() => d.remove()}>
          <Icon name="trash" />
        </button>
      </div>
      {k === 'decor' && (
        <>
          <small className="mint">{t.sceneryOnly}</small>
          <SelectField
            name={t.type}
            options={scenery}
            labels={t.decors}
            value={p.decor!}
            change={(decor) => d.edit({ decor })}
          />
        </>
      )}
      {field('x', 'X', -80, 80, 0.05)}
      {field('z', 'Z', -80, 80, 0.05)}
      {field('y', t.elevation, -8, 24, 0.05)}
      {k !== 'cup' && field('yaw', t.heading, -360, 360, 5, '°')}
      {p.width !== undefined && field('width', t.width, 0.1, 24)}
      {p.length !== undefined && field('length', t.length, 0.05, 48)}
      {p.height !== undefined && field('height', t.height, 0.04, 12, 0.05)}
      {track && k !== 'green' && k !== 'fork' && k !== 'cross' && field('rise', t.rise, -12, 12, 0.05)}
      {p.turn !== undefined && field('turn', t.turn, -360, 360, 5, '°')}
      {isArc(p) && field('bank', t.tilt, -0.9, 0.9, 0.025, 'm/m')}
      {isArc(p) && field('edgeWidth', t.edgeWidth, 0, p.width! * 0.85, 0.05)}
      {(k === 'gate' || k === 'rotor') && (
        <>
          {field('speed', t.speed, -240, 240, 5, '°/s')}
          {field('phase', t.phase, -360, 360, 10, '°')}
        </>
      )}
      {track && (
        <>
          <SelectField
            name={t.surface}
            options={surfaces}
            labels={t.surfaces}
            value={p.surface ?? 'felt'}
            change={(surface) => d.edit({ surface })}
          />
          {field('shelter', t.shelter, 0, 1, 0.1, '')}
          <PaintField
            name={t.shade}
            value={p.color ?? d.hole.conditions.turf}
            change={(color) => d.edit({ color })}
          />
          {p.color && (
            <button className="secondary" onClick={() => d.edit({ color: undefined })}>
              {t.inherit}
            </button>
          )}
          <h3>{t.rails}</h3>
          <div className="wall-buttons">
            {(
              [
                [LEFT, t.left],
                [RIGHT, t.right],
                [START, t.rear],
                [END, t.front],
              ] as const
            ).map(([mask, label]) =>
              k === 'green' && mask === END ? null : (
                <button
                  key={mask}
                  onClick={() => d.edit({ walls: (p.walls ?? 0) ^ mask })}
                  aria-pressed={!!((p.walls ?? 0) & mask)}
                >
                  {label}
                </button>
              ),
            )}
          </div>
        </>
      )}
      {(track || ['rail', 'gate', 'rotor'].includes(k)) && (
        <SelectField
          name={t.material}
          options={['', ...trims]}
          labels={[t.inherit, ...t.trims]}
          value={p.trim ?? ''}
          change={(trim) => d.edit({ trim: trim || undefined })}
        />
      )}
    </>
  )
}
function Environment({ g }: { g: Game }) {
  const d = g.studio!.d,
    t = g.lang,
    env = d.hole.conditions
  const field = (
    key: 'daylight' | 'wind' | 'bearing' | 'gust' | 'lights' | 'vegetation',
    name: string,
    min: number,
    max: number,
    step = 0.1,
    unit = '',
  ) => (
    <NumberField
      name={name}
      value={env[key]}
      min={min}
      max={max}
      step={step}
      unit={unit}
      change={(value) => d.conditions({ [key]: value })}
    />
  )
  return (
    <>
      <SelectField
        name={t.place}
        options={places}
        labels={cities}
        value={env.place}
        change={(place) => d.conditions({ place })}
      />
      <NumberField
        name={t.par}
        value={d.hole.par}
        min={1}
        max={8}
        step={1}
        change={(v) => d.par(Math.round(v))}
      />
      {field('daylight', t.daylight, 0, 1, 0.05)}
      <div className="prop-field">
        {t.cycle}
        <Switch name={t.cycle} value={env.cycle} change={(cycle) => d.conditions({ cycle })} />
      </div>
      {field('wind', t.wind, 0, 16, 0.25, 'm/s')}
      {field('bearing', t.windDir, -360, 360, 5, '°')}
      {field('gust', t.windGust, 0, 1, 0.05)}
      {field('vegetation', t.vegetation, 0, 2, 0.25)}
      {field('lights', t.lights, 0, 2, 0.25)}
      <PaintField name={t.shade} value={env.turf} change={(turf) => d.conditions({ turf })} />
      <SelectField
        name={t.material}
        options={trims}
        labels={t.trims}
        value={env.border}
        change={(border) => d.conditions({ border })}
      />
    </>
  )
}
function Checks({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang
  const proof = d.data.proof
  return (
    <>
      {!s.issues.length && (
        <p className="check mint">
          <Icon name="tick" />
          {t.noErrors}
        </p>
      )}
      {s.issues.map((v, i) => (
        <button
          key={i}
          className={'issue ' + (v.fatal ? 'error' : '')}
          onClick={() => s.selectIssue(v)}
        >
          <Icon name="warning" size={18} />
          {t.problems[v.key]}
        </button>
      ))}
      {!s.issues.some((v) => v.fatal) && (
        <button className="secondary" onClick={() => void g.duel()}>
          <Icon name="players" />
          {t.duel}
        </button>
      )}
      {proof ? (
        <div className="proof">
          <p className="mint">
            {t.verified} · {proof.player}
          </p>
          <small>
            {new Date(proof.completed).toLocaleDateString(g.prefs.language)} ·{' '}
            {strokeCount(t, proof.shots.length)}
          </small>
          {proof.shots.map((cmd, i) => (
            <small key={i}>
              #{i + 1} · {cmd.yaw.toFixed(2)}° · {(100 * cmd.power).toFixed(1)}% · {cmd.tick}/120 s
            </small>
          ))}
        </div>
      ) : (
        <p>{t.finishTest}</p>
      )}
    </>
  )
}
export function Inspector({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang
  const versions = g.library.find(d.hole.id)?.history ?? []
  const tab = s.tab
  return (
    <div className="properties">
      {tab === 'properties' || tab === 'parts' ? (
        <Properties key={d.selected?.id} g={g} />
      ) : tab === 'conditions' ? (
        <Environment g={g} />
      ) : tab === 'validation' ? (
        <Checks g={g} />
      ) : (
        <>
          <p>{t.historyNotice}</p>
          {!versions.length && <small>{t.noVersions}</small>}
          {versions.map((v) => (
            <button className="version" key={v.hole.revision} onClick={() => d.restore(v)}>
              <span>
                v{v.hole.revision}
                <small>
                  {v.hole.parts.length} {t.parts.toLowerCase()}
                </small>
              </span>
              <Icon name="refresh" size={16} />
              {t.restore}
            </button>
          ))}
        </>
      )}
    </div>
  )
}
