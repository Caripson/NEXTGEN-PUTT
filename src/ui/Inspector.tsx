import { strokeCount } from '../lang/counts'
import type { Game } from '../game'
import type { Part } from '../course/model'
import {
  END,
  LEFT,
  RIGHT,
  START,
  isArc,
  isTrack,
  weatherEffects,
  scenery,
  surfaces,
  trims,
} from '../course/model'
import { normalize, WATER } from '../course/geometry'
import { localWeather } from '../course/weather'
import { isAnimal, canRoute, cruise } from '../course/fauna'
import { MAX_PARTS } from '../course/format'
import { pigments } from '../course/finishes'
import { isShape } from '../course/contour'
import type { IslandSoil } from '../course/landform'
import { LayerTools, Protected } from './LayerTools'
import { BeamFields } from './BeamFields'
import { IslandFields } from './IslandFields'
import { BaseControls } from './BaseControls'
import { ShapeToggle } from './ShapeBar'
import { GroupInspector, SetActions } from './GroupInspector'
import { Landscapes } from './Landscapes'
import { proofArguments, uniqueMarker } from '../editor/draft'
import { Icon } from './Icon'
import { NumberField, PaintField, SelectField } from './Fields'
import { Switch } from './Settings'
import { PiecePreview, tip } from './PiecePreview'
import { nameOf, toolOf } from '../editor/palette'
import { isPassage, isMovingTool, hasCustomBody } from '../course/obstacles'
import { objects, objectTints } from '../course/objects'
function Properties({ g }: { g: Game }) {
  const t = g.lang,
    d = g.studio!.d,
    selected = d.selected
  if (d.multiple) return <GroupInspector g={g} />
  if (!selected)
    return (
      <div className="prop-help">
        <Icon name="cursor" size={31} />
        <p>{t.selectPart}</p>
        <p>{t.socketHelp}</p>
        <button
          className="secondary expand-selection"
          onClick={() => g.studio!.multi()}
          aria-pressed={g.studio!.marquee}
        >
          <Icon name="multi" size={18} />
          {t.selection.multi}
        </button>
        <button className="secondary expand-selection" onClick={() => g.studio!.activate('layers')}>
          <Icon name="list" size={18} />
          {t.selection.layers} · {d.hole.parts.length}
        </button>
      </div>
    )
  const p = normalize(selected)
  const k = p.kind
  const track = isTrack(p)
  const shade = p.decor ? objectTints[p.decor] : undefined
  const picker =
    shade ??
    (
      {
        island: '#a89060',
        cave: '#77695b',
        pyramidGate: '#dfb56f',
        castleGate: '#a59587',
        wedge: '#e7a74f',
        bumper: '#b02d3f',
        gate: '#9b4434',
        turnstile: '#13727c',
        rotor: '#eb5743',
        slider: '#c83235',
        shutters: '#a6342b',
        orbit: '#187f91',
        pendulum: '#195849',
      } as Partial<Record<Part['kind'], string>>
    )[k]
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
      change={(v) => g.studio!.adjust(key, v)}
    />
  )
  return (
    <>
      <details className="piece-note">
        <summary className="piece-title" aria-label={t.buildTip + ' · ' + nameOf(t, toolOf(p))}>
          <PiecePreview tool={toolOf(p)} />
          <b>{nameOf(t, toolOf(p))}</b>
          <Icon name="info" size={18} />
        </summary>
        <p>{tip(toolOf(p), g.prefs.language, t.sceneryOnly)}</p>
        <button
          className="pin-guide"
          aria-pressed={g.studio!.rack.pins.includes(toolOf(p))}
          onClick={() => g.studio!.togglePin(toolOf(p))}
        >
          <Icon name="star" size={18} />
          {g.studio!.rack.pins.includes(toolOf(p)) ? t.tools.unpin : t.tools.pin}
        </button>
      </details>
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
      {(track || uniqueMarker(k)) && g.studio!.pathSource && (
        <button
          type="button"
          className="area-trigger"
          onClick={() => g.studio!.startPath(true)}
          title={t.draw.reviseTip}
        >
          <Icon name="route" size={18} />
          {t.draw.revise}
        </button>
      )}
      {isShape(p) && (
        <button type="button" className="area-trigger" onClick={() => g.studio!.startSculpt(selected)}>
          <Icon name="contour" size={18} />
          {t.sculpt.edit}
        </button>
      )}
      {track && (
        <button
          className="area-trigger"
          type="button"
          onClick={() => g.studio!.startLandscape(true, p.id)}
        >
          <Icon name="brush" size={18} />
          {t.coat.title}
        </button>
      )}
      {k === 'inlay' && (
        <>
          <SelectField
            name={t.surface}
            options={surfaces}
            labels={t.surfaces}
            value={p.surface ?? 'rough'}
            change={(surface) => d.edit({ surface })}
          />
          <PaintField
            name={t.shade}
            value={p.color ?? pigments[p.surface ?? 'rough']}
            change={(color) => d.edit({ color })}
          />
          {p.color && (
            <button className="secondary" onClick={() => d.edit({ color: undefined })}>
              {t.restoreColor}
            </button>
          )}
        </>
      )}
      <ShapeToggle g={g} />
      {k === 'island' && (
        <>
          <small className="mint">{t.sceneryOnly}</small>
          <IslandFields
            g={g}
            soil={p.mount as IslandSoil}
            beach={p.edgeWidth!}
            update={({ soil, beach }) =>
              d.edit(soil ? { mount: soil, color: undefined } : { edgeWidth: beach })
            }
          />
        </>
      )}
      {k === 'decor' && (
        <>
          <small className="mint">{t.sceneryOnly}</small>
          <SelectField
            name={t.type}
            options={scenery}
            labels={scenery.map((v) => t.decors[v])}
            value={p.decor!}
            change={(decor) =>
              d.edit({
                decor,
                height: objects[decor].height,
                lamp: undefined,
                route: undefined,
                ...(objects[decor].floating && !objects[p.decor!].floating ? { y: WATER } : {}),
                ...(!objects[decor].floating && objects[p.decor!].floating && p.y === WATER
                  ? { y: 0 }
                  : {}),
                color: undefined,
                speed: undefined,
                phase: undefined,
              })
            }
          />
          {p.decor === 'spotlight' && <BeamFields p={p} g={g} />}
          {!isAnimal(p) && <BaseControls g={g} props={[p]} />}
        </>
      )}
      {(hasCustomBody(k) || isMovingTool(k)) && (
        <small className="physical-note">
          {t.physical}
          {isPassage(k) && <span>{t.archNote}</span>}
        </small>
      )}
      {canRoute(p) && (
        <button type="button" className="timing-trigger" onClick={() => g.studio!.startTiming(true)}>
          <Icon name="trajectory" size={18} />
          {t.motion.title}
          {p.route ? ' · ' + p.route.pins.length : ''}
        </button>
      )}
      {field('x', 'X', -80, 80, 0.05)}
      {field('z', 'Z', -80, 80, 0.05)}
      {field('y', t.elevation, -8, 24, 0.05)}
      {k !== 'cup' && field('yaw', t.heading, -360, 360, 5, '°')}
      {k !== 'decor' &&
        !p.route &&
        p.width !== undefined &&
        field(
          'width',
          isPassage(k) || k === 'shutters' || k === 'pendulum'
            ? t.openingWidth
            : k === 'orbit'
              ? t.orbitWidth
              : k === 'slider'
                ? t.travel
                : t.width,
          0.1,
          24,
        )}
      {!p.route &&
        p.length !== undefined &&
        field(
          'length',
          k === 'shutters' ? t.leafWidth : k === 'orbit' ? t.orbitDepth : t.length,
          0.05,
          48,
        )}
      {p.height !== undefined &&
        field(
          'height',
          p.decor === 'koi'
            ? t.length
            : p.decor === 'butterfly'
              ? t.motion.span
              : k === 'cave'
                ? t.vaultHeight
                : isPassage(k)
                  ? t.openingHeight
                  : t.height,
          0.04,
          12,
          0.05,
        )}
      {track &&
        k !== 'contour' &&
        k !== 'green' &&
        k !== 'fork' &&
        k !== 'cross' &&
        field('rise', t.rise, -12, 12, 0.05)}
      {p.turn !== undefined && field('turn', t.turn, -360, 360, 5, '°')}
      {isArc(p) && field('bank', t.tilt, -0.9, 0.9, 0.025, 'm/m')}
      {isArc(p) && field('edgeWidth', t.edgeWidth, 0, p.width! * 0.85, 0.05)}
      {isMovingTool(k) && (
        <>
          <button type="button" className="timing-trigger" onClick={() => g.studio!.startTiming()}>
            <Icon name="clock" size={18} />
            {t.timing.title}
          </button>
          {field('speed', t.speed, -240, 240, 5, '°/s')}
          {field('phase', t.phase, -360, 360, 10, '°')}
        </>
      )}
      {isAnimal(p) && (
        <>
          {field('speed', t.speed, -240, 240, 2, '°/s', cruise(p))}
          {field('phase', t.phase, -360, 360, 5, '°', 0)}
        </>
      )}
      {p.decor === 'wheel' && (
        <>
          {field('speed', t.speed, -240, 240, 1, '°/s', 3)}
          {field('phase', t.phase, -360, 360, 5, '°', 0)}
        </>
      )}
      {p.decor === 'windmill' && (
        <>
          {field('speed', t.speed, -240, 240, 5, '°/s', -18)}
          {field('phase', t.phase, -360, 360, 10, '°', 35)}
        </>
      )}
      {picker && (
        <>
          <PaintField
            name={t.accentColor}
            value={p.color ?? picker}
            change={(color) => d.edit({ color })}
          />
          {p.color && (
            <button className="secondary" onClick={() => d.edit({ color: undefined })}>
              {t.restoreColor}
            </button>
          )}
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
          {k !== 'contour' && (
            <>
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
        </>
      )}
      {(track || k === 'rail' || isMovingTool(k) || hasCustomBody(k)) && (
        <SelectField
          name={t.material}
          options={['', ...trims]}
          labels={[t.inherit, ...t.trims]}
          value={p.trim ?? ''}
          change={(trim) => d.edit({ trim: trim || undefined })}
        />
      )}
      <SetActions g={g} />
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
      <Landscapes g={g} />
      <button
        type="button"
        className="paint-trigger sky-start"
        onClick={() => g.studio!.startSky(g.prefs.reduced)}
      >
        <Icon name="sunshine" size={18} />
        {t.sky.title}
      </button>
      <button type="button" className="paint-trigger" onClick={() => g.studio!.startLandscape()}>
        <Icon name="brush" size={18} />
        {t.paint.title}
      </button>
      <div className="prop-field">
        {t.showScenery}
        <Switch
          name={t.showScenery}
          value={g.studio!.planScenery}
          change={() => g.studio!.toggleScenery()}
        />
      </div>
      <SelectField
        name={t.effectLabel}
        options={['', ...weatherEffects] as const}
        labels={[t.localWeather, ...weatherEffects.map((key) => t.effectsByName[key])]}
        value={env.weather ?? ''}
        change={(weather) => d.conditions({ weather: weather || undefined })}
      />
      {localWeather(env).name === 'petals' ? (
        <div className="prop-field">
          {t.petalDrag}
          <Switch
            name={t.petalDrag}
            value={!!env.petalDrag}
            change={(enabled) => d.conditions({ petalDrag: enabled || undefined })}
          />
        </div>
      ) : env.weather && env.weather !== 'clear' ? (
        <small className="weather-note">{t.weatherInfo}</small>
      ) : null}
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
      <button type="button" className="secondary" onClick={() => g.share([d.hole])}>
        <Icon name="share" /> {t.link.title}
      </button>
      {proof ? (
        <div className="proof">
          <p className="mint">
            {t.verified} · {proof.player}
          </p>
          <small>
            {new Date(proof.completed).toLocaleDateString(g.prefs.language)} ·{' '}
            {strokeCount(t, proof.shots.length)}
          </small>
          <small>
            {t.roundSeed} {proof.seed}
          </small>
          {proof.shots.map((cmd, i) => (
            <small key={i}>
              #{i + 1} · {cmd.yaw.toFixed(2)}° · {(100 * cmd.power).toFixed(1)}% · {cmd.tick}/120 s
            </small>
          ))}
          <details>
            <summary>{t.testCommands}</summary>
            <p>{t.checkHint}</p>
            <textarea
              aria-label={t.testCommands}
              rows={4}
              readOnly
              value={proofArguments(proof)}
              onFocus={(event) => event.currentTarget.select()}
            />
          </details>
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
        <>
          <LayerTools g={g} />
          {d.anyLocked ? <Protected g={g} /> : <Properties key={d.selected?.id} g={g} />}
        </>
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
