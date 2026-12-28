import type { Language } from '../lang/en'
import { part } from '../course/model'
import { driveLine, MAX_PINS, MAX_HOLD, PIN_LIMIT } from '../course/motion'
import { preset, templates } from '../editor/motion'
import type { Timing } from '../editor/timing'
import { NumberField } from './Fields'
import { Icon } from './Icon'
import './motion.css'

const traces = templates.map((id) => {
  const route = preset(id)
  const points = driveLine({ ...part('orbit', 'shape'), route })
  return {
    id,
    d: 'M' + points.map((q) => [q.x, q.z].map((n) => (n * 11).toFixed(2)).join(' ')).join(' L'),
  }
})
export function MotionPanel({ t, m, focus }: { t: Language; m: Timing; focus: () => void }) {
  const b = t.motion,
    p = m.active,
    pen = m.motion,
    r = pen.route,
    pin = pen.selected
  const speed = Math.abs(p.speed ?? 0),
    period = speed ? 360 / speed : 0
  if (!pen.editable) return <p>{t.layer.blocked}</p>
  const hold = pin?.hold ?? 0
  const others = (r?.pins ?? []).reduce((sum, q) => sum + (q.hold ?? 0), 0) - hold
  return (
    <section className="motion-tools">
      <p>{r ? b.instructions : m.scenic ? b.animal : b.start}</p>
      {m.scenic && period > 0 && (
        <button
          className="secondary drive-period"
          type="button"
          disabled={period > 30}
          onClick={() => m.window(period)}
        >
          <Icon name="clock" size={17} />
          {b.cycle} · {period.toFixed(2)} s
        </button>
      )}
      <div className="motion-presets">
        {traces.map(({ id, d }) => (
          <button
            type="button"
            className="secondary"
            key={id}
            onClick={() => {
              pen.shape(id)
              focus()
            }}
          >
            <svg width="26" height="24" viewBox="-13 -12 26 24" aria-hidden="true">
              <path d={d} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" fill="none" />
            </svg>
            {b[id]}
          </button>
        ))}
      </div>
      {r && pin && (
        <>
          <div className="motion-cycle">
            <button
              type="button"
              aria-pressed={!r.loop}
              onClick={() => {
                if (r.loop) pen.loop()
              }}
            >
              {b.back}
            </button>
            <button
              type="button"
              aria-pressed={r.loop}
              disabled={r.pins.length < 3}
              onClick={() => {
                if (!r.loop) pen.loop()
              }}
            >
              {b.loop}
            </button>
          </div>
          <div className="motion-index">
            <button
              type="button"
              className="secondary"
              aria-label={b.prev}
              onClick={() => pen.focus((pen.index + r.pins.length - 1) % r.pins.length)}
            >
              <Icon name="left" size={17} />
            </button>
            <strong>
              {b.pin} {pen.index + 1} / {r.pins.length}
            </strong>
            <button
              type="button"
              className="secondary"
              aria-label={b.next}
              onClick={() => pen.focus((pen.index + 1) % r.pins.length)}
            >
              <Icon name="chevron" size={17} />
            </button>
          </div>
          <div className="motion-pair">
            <button
              type="button"
              className="secondary"
              disabled={r.pins.length >= MAX_PINS}
              onClick={() => pen.split()}
            >
              {b.split}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={r.pins.length <= (r.loop ? 3 : 2)}
              onClick={() => pen.remove()}
            >
              {b.remove}
            </button>
          </div>
          <NumberField
            name={b.x}
            min={-PIN_LIMIT}
            max={PIN_LIMIT}
            unit="m"
            step={0.05}
            value={pin.x}
            change={(x) => pen.edit({ x })}
          />
          <NumberField
            name={b.z}
            min={-PIN_LIMIT}
            max={PIN_LIMIT}
            unit="m"
            step={0.05}
            value={pin.z}
            change={(z) => pen.edit({ z })}
          />
          <NumberField
            name={b.wait}
            value={hold}
            unit="%"
            min={0}
            max={Math.max(0, MAX_HOLD - others)}
            step={1}
            change={(hold) => pen.edit({ hold })}
          />
          <p>
            {period
              ? b.wait +
                ' ' +
                ((period * hold) / 100).toFixed(2) +
                ' s · ' +
                b.cycle +
                ' ' +
                period.toFixed(2) +
                ' s'
              : m.scenic
                ? b.animal
                : b.paused}
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => m.set({ phase: pen.phaseAt(m.time) })}
          >
            <Icon name="target" size={18} />
            {b.here}
          </button>
          <p>{b.note}</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              pen.shape()
              focus()
            }}
          >
            {b.reset}
          </button>
        </>
      )}
    </section>
  )
}
