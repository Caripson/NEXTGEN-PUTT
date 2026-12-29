import type { Game } from '../game'
import type { Language } from '../lang/en'
import { dimensions, dimensionValue, isDimension, unit, type Dimension } from '../editor/reshape'
import { Icon } from './Icon'
import { adjustable } from '../editor/edges'
import './shape.css'

function label(t: Language, key: Dimension) {
  switch (key) {
    case 'y':
      return t.elevation
    case 'yaw':
      return t.heading
    case 'bank':
      return t.tilt
    default:
      return t[key]
  }
}

export function ShapeToggle({ g }: { g: Game }) {
  const s = g.studio!,
    t = g.lang.reshape
  const enabled = !!s.shapeKey
  const plan = s.plan
  const p = s.d.selected
  const direct = !enabled && p && adjustable(p) && !s.d.multiple
  const linked = direct ? s.joins : undefined
  return (
    <>
      <button
        className="shape-toggle"
        type="button"
        aria-pressed={enabled}
        onClick={() => s.toggleShape()}
      >
        <Icon name="ruler" size={18} />
        {t.title}
        <Icon name={enabled ? 'tick' : 'chevron'} size={16} />
      </button>
      {direct && (
        <div className="direct-hint">
          <span>{t.edges}</span>
          {linked?.available && (
            <button
              type="button"
              className="join-grips"
              title={t.link}
              aria-label={t.link}
              aria-pressed={s.link}
              onClick={() => {
                s.link = !s.link
                s.invalidate()
              }}
            >
              <Icon name={s.link ? 'link' : 'unlink'} size={18} />
              <span>{linked.attached.size}</span>
            </button>
          )}
        </div>
      )}
      {plan && (
        <div className="shape-notes">
          {plan.available && (
            <b>
              {s.link ? plan.attached.size : 0} {t.count}
            </b>
          )}
          <p>{plan.closed ? t.closed : plan.available ? t.tip : t.alone}</p>
        </div>
      )}
    </>
  )
}

export function ShapeBar({ g }: { g: Game }) {
  const s = g.studio!,
    p = s.d.selected!,
    k = s.shapeKey!,
    t = g.lang,
    b = t.reshape,
    plan = s.plan!
  const name = (key: Dimension) => (p.kind === 'decor' && key === 'width' ? t.mount : label(t, key))
  const v = dimensionValue(p, k)
  const step = unit(k) === '°' ? 1 : k === 'bank' ? 0.01 : 0.05
  const apply = (sign: number) => s.adjust(k, +(v + sign * step).toFixed(4))
  const linked = plan.available && s.link
  return (
    <div className="studio-viewbar shape-bar" aria-label={b.title} role="group">
      {s.blocked && (
        <span className="shape-alert" role="alert">
          {b.blocked}
        </span>
      )}
      <button
        type="button"
        className="studio-btn"
        title="3D"
        aria-label="3D"
        aria-pressed={s.d.view.inspect}
        onClick={() => s.inspect()}
      >
        <Icon name="cube" size={19} />
      </button>
      {plan.available && (
        <button
          type="button"
          className="studio-btn link-toggle"
          title={b.link}
          aria-label={b.link}
          aria-pressed={linked}
          onClick={() => {
            s.link = !s.link
            s.blocked = false
            s.invalidate()
          }}
        >
          <Icon name={linked ? 'link' : 'unlink'} size={19} />
          {linked && <span>{plan.attached.size}</span>}
        </button>
      )}
      <button
        type="button"
        className="studio-btn"
        title={b.less}
        aria-label={b.less}
        onClick={() => apply(-1)}
      >
        <Icon name="minus" size={18} />
      </button>
      <label className="shape-value">
        <select
          aria-label={b.dimension}
          value={k}
          onChange={(e) => {
            const id = e.currentTarget.value
            if (isDimension(id)) s.selectDimension(id)
          }}
        >
          {dimensions(p).map((n) => (
            <option key={n} value={n}>
              {name(n)}
            </option>
          ))}
        </select>
        <span>{name(k)}</span>
        <output>
          {+v.toFixed(3)} {unit(k)}
        </output>
        <Icon name="down" size={15} />
      </label>
      <button
        type="button"
        className="studio-btn"
        title={b.more}
        aria-label={b.more}
        onClick={() => apply(1)}
      >
        <Icon name="plus" size={18} />
      </button>
      <button
        type="button"
        className="studio-btn"
        title={b.done}
        aria-label={b.done}
        onClick={() => s.toggleShape()}
      >
        <Icon name="tick" size={20} />
      </button>
    </div>
  )
}
