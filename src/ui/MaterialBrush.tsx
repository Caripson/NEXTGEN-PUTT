import { pigments } from '../course/finishes'
import { isTrack, surfaces } from '../course/model'
import type { Game } from '../game'
import { Icon } from './Icon'
import { NumberField, PaintField } from './Fields'

export function MaterialBrush({ g, select }: { g: Game; select: () => void }) {
  const s = g.studio!,
    l = s.landscape!,
    nib = l.nib,
    t = g.lang,
    b = t.coat
  const tracks = l.course.hole.parts.filter(isTrack)
  const editable = tracks.filter((q) => !q.locked)
  const material = nib.material
  return (
    <>
      <div className="material-pans" role="group" aria-label={t.surface}>
        {([...surfaces, 'water'] as const).map((mat, index) => {
          const title = mat === 'water' ? t.partNames.water : t.surfaces[index]
          return (
            <button
              key={mat}
              type="button"
              aria-pressed={material === mat && !l.style.erase}
              data-finish={mat}
              onClick={() => {
                if (material !== mat) delete nib.color
                nib.material = mat
                select()
              }}
            >
              <i />
              <span>{title}</span>
            </button>
          )
        })}
      </div>
      <NumberField
        name={t.width}
        value={+(2 * nib.radius).toFixed(3)}
        min={0.16}
        max={5}
        step={0.05}
        unit="m"
        change={(v) => {
          nib.radius = v / 2
          s.invalidate()
        }}
      />
      <label className="paint-preset">
        {b.target}
        <select
          aria-label={b.target}
          value={nib.target ?? ''}
          onChange={(e) => {
            nib.target = e.currentTarget.value || undefined
            select()
            s.refreshPlanting()
            s.fit()
          }}
        >
          <option value="">{b.top}</option>
          {editable.map((p) => (
            <option key={p.id} value={p.id}>
              {tracks.indexOf(p) + 1}. {t.partNames[p.kind]} · {+p.y.toFixed(2)} m
              {p.layer ? ' · ' + p.layer : ''}
            </option>
          ))}
        </select>
      </label>
      {!l.style.erase && (
        <>
          {material !== 'water' && material !== 'sand' && (
            <>
              <PaintField
                name={b.swatch}
                value={
                  nib.color ??
                  (material === 'felt' ? l.course.hole.conditions.turf : pigments[material])
                }
                change={(color) => {
                  nib.color = color
                  s.invalidate()
                }}
              />
              {nib.color && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    delete nib.color
                    s.invalidate()
                  }}
                >
                  {t.restoreColor}
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="area-trigger"
            disabled={!l.canVary}
            onClick={() => s.refreshPlanting('vary')}
          >
            <Icon name="brush" size={18} />
            {b.stroke}
          </button>
        </>
      )}
      <p>{l.style.erase ? b.descErase : b.desc}</p>
    </>
  )
}
