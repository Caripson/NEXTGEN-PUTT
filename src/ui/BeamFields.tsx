import type { Game } from '../game'
import type { Part } from '../course/model'
import { beamLimits, standardBeam, train, type Beam } from '../course/beam'
import { NumberField } from './Fields'

export function BeamFields({ g, p }: { g: Game; p: Part }) {
  const t = g.lang.beam
  const draft = g.studio!.d
  const beam = p.lamp ?? standardBeam
  const field = (k: keyof Beam) => {
    const [min, max] = beamLimits[k]
    return (
      <NumberField
        name={t[k]}
        value={beam[k]}
        min={min}
        max={max}
        step={0.05}
        unit={k === 'intensity' ? '×' : 'm'}
        change={(n) => draft.edit({ lamp: { ...beam, [k]: n } })}
      />
    )
  }
  return (
    <>
      <small className="physical-note">{t.target}</small>
      <div className="beam-presets">
        {(['cup', 'tee'] as const).map((key) => {
          const marker = draft.hole.parts.find((v) => v.kind === key)
          return (
            <button
              key={key}
              className="secondary"
              disabled={!marker}
              onClick={() => marker && draft.edit(train(p, marker))}
            >
              {t[key]}
            </button>
          )
        })}
      </div>
      {field('distance')}
      {field('rise')}
      {field('radius')}
      {field('intensity')}
      {p.lamp && (
        <button className="secondary" onClick={() => draft.edit({ lamp: undefined })}>
          {t.reset}
        </button>
      )}
    </>
  )
}
