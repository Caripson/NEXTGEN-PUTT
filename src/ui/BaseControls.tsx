import { mounts, type Part } from '../course/model'
import { baseWidth, customBase } from '../course/objects'
import type { Game } from '../game'
import { NumberField, SelectField } from './Fields'

export function BaseControls({ g, props }: { g: Game; props: Part[] }) {
  const t = g.lang,
    s = g.studio!,
    d = s.d
  const p = props[0],
    single = !d.multiple
  const kind = p.mount ?? 'none'
  const same = props.every((q) => (q.mount ?? 'none') === kind)
  const update = (patch: Partial<Part>) => {
    if (single) d.edit(patch)
    else d.changeGroup((q) => (q.kind === 'decor' ? { ...q, ...patch } : q))
  }
  return (
    <>
      <SelectField
        name={t.mount}
        options={same ? mounts : ['', ...mounts]}
        labels={same ? t.mounts : ['—', ...t.mounts]}
        value={same ? kind : ''}
        change={(mount) => {
          if (mount)
            update({ mount, ...(mount === 'auto' || mount === 'none' ? { width: undefined } : {}) })
        }}
      />
      {same && customBase(p) && (
        <>
          {kind !== 'pier' && kind !== 'plinth' && <small className="mint">{t.baseHint}</small>}
          <NumberField
            name={t.baseWidth}
            min={0.1}
            max={24}
            unit="m"
            step={0.1}
            value={baseWidth(p)}
            change={(width) => (single ? s.adjust('width', width) : update({ width }))}
          />
          {props.some((q) => q.width !== undefined) && (
            <button type="button" className="secondary" onClick={() => update({ width: undefined })}>
              {t.baseReset}
            </button>
          )}
        </>
      )}
    </>
  )
}
