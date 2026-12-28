import { isBackdrop } from '../course/model'
import { groupOf, nameOf, shelves, toolOf, type Shelf } from '../editor/palette'
import type { Game } from '../game'
import { Icon } from './Icon'
import { PiecePreview } from './PiecePreview'
import { LayerTools, LayerGroups } from './LayerTools'
import { SaveSet } from './BuildSets'

const normalized = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

export function Layers({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.selection
  const term = normalized(s.layerSearch)
  const items = d.hole.parts
    .map((p, index) => ({ p, num: index + 1, tool: toolOf(p) }))
    .filter(({ p, num, tool }) => {
      if (s.layerShelf !== 'all' && groupOf(tool) !== s.layerShelf) return false
      return (
        !term ||
        normalized(
          [nameOf(t, tool), num, tool, t.collections[groupOf(tool)], p.layer].join(' '),
        ).includes(term)
      )
    })
    .reverse()
  const ids = new Set(d.ids)
  function all(free = false) {
    if (items.some(({ p }) => isBackdrop(p))) s.planScenery = true
    d.selectMany(items.filter(({ p }) => !free || !p.locked).map(({ p }) => p.id))
  }
  return (
    <div className="layers">
      <div className="layer-filters">
        <div className="layer-summary">
          <button
            aria-label={b.multi}
            title={b.multi}
            aria-pressed={s.marquee}
            onClick={() => s.multi()}
          >
            <Icon name="multi" size={18} />
          </button>
          <button
            disabled={!ids.size}
            className="secondary"
            aria-label={b.edit}
            onClick={() => s.activate('properties')}
          >
            {t.edit} · {ids.size}
          </button>
          <button aria-label={b.clear} title={b.clear} disabled={!ids.size} onClick={() => d.select()}>
            <Icon name="close" size={17} />
          </button>
        </div>
        <div className="layer-search">
          <select
            aria-label={t.category + ' · ' + b.layers}
            value={s.layerShelf}
            onChange={(e) => {
              s.layerShelf = e.target.value as Shelf
              s.invalidate()
            }}
          >
            {shelves.map((key) => (
              <option key={key} value={key}>
                {t.collections[key]}
              </option>
            ))}
          </select>
          <input
            type="search"
            aria-label={b.filter}
            placeholder={b.filter}
            value={s.layerSearch}
            onChange={(e) => {
              s.layerSearch = e.target.value
              s.invalidate()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                s.layerSearch = ''
                s.invalidate()
                e.currentTarget.blur()
              }
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </div>
        <button className="all-layers" disabled={!items.length} onClick={() => all()}>
          {s.layerSearch || s.layerShelf !== 'all' ? b.matching : b.selectAll} · {items.length}
        </button>
      </div>
      <LayerTools g={g} />
      <LayerGroups g={g} />
      {items.some(({ p }) => p.locked) && (
        <button
          className="secondary"
          disabled={!items.some(({ p }) => !p.locked)}
          onClick={() => all(true)}
        >
          {t.layer.mark}
        </button>
      )}
      {!!ids.size && <SaveSet g={g} />}
      {!items.length && <p>{b.nothing}</p>}
      <div className="layer-list">
        {items.map(({ p, num, tool }) => {
          const title = nameOf(t, tool),
            label = title + ' ' + num
          return (
            <div key={p.id} data-selected={ids.has(p.id)}>
              <button
                aria-label={t.select + ' ' + label}
                aria-pressed={ids.has(p.id)}
                onClick={() => {
                  if (isBackdrop(p)) s.planScenery = true
                  d.toggle(p.id)
                }}
              >
                <PiecePreview tool={tool} />
                <span>
                  <b>{title}</b>
                  <small>
                    #{num} · {+p.y.toFixed(2)} m{p.layer ? ' · ' + p.layer : ''}
                  </small>
                </span>
                {p.locked && <Icon name="lock" size={15} />}
                {ids.has(p.id) && <Icon name="tick" size={15} />}
              </button>
              <button aria-label={b.focus + ' ' + label} title={b.focus} onClick={() => s.focus(p.id)}>
                <Icon name="focus" size={16} />
              </button>
            </div>
          )
        })}
      </div>
      <p>{b.hint}</p>
    </div>
  )
}
