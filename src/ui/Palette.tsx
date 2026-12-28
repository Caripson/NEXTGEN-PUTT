import { commands } from './commands'
import { useRef } from 'react'
import { MAX_PARTS } from '../course/format'
import { isScenery } from '../course/objects'
import { uniqueMarker } from '../editor/draft'
import { nameOf, sections, shelves, type Shelf } from '../editor/palette'
import type { Game } from '../game'
import { PiecePreview } from './PiecePreview'
import { Icon } from './Icon'
export function Palette({ g }: { g: Game }) {
  const studio = g.studio!,
    t = g.lang
  const panel = useRef<HTMLDivElement>(null)
  const max = studio.d.hole.parts.length >= MAX_PARTS
  const all =
    studio.shelf === 'recent'
      ? [{ title: t.recentTools, tools: studio.lastTools }]
      : studio.shelf === 'pins'
        ? [{ title: t.tools.favorite, tools: studio.rack.pins }]
        : sections(
            studio.rack.pins.length ? { ...t, essentials: t.tools.favorite } : t,
            studio.shelf,
            studio.search,
            studio.rack.pins,
          )
  function filter(group: Shelf | 'recent' | 'pins', query = '') {
    studio.shelf = group
    studio.search = query
    studio.clearTool()
    studio.invalidate()
    if (panel.current) panel.current.scrollTop = 0
  }
  return (
    <div className="palette" ref={panel}>
      <div className="part-filter">
        <select
          value={studio.shelf}
          aria-label={t.category}
          onChange={(e) => filter(e.target.value as Shelf | 'recent' | 'pins')}
        >
          {shelves.map((key) => (
            <option key={key} value={key}>
              {t.collections[key]}
            </option>
          ))}
          {studio.rack.pins.length > 0 && <option value="pins">{t.tools.favorite}</option>}
          {studio.lastTools.length > 0 && <option value="recent">{t.recentTools}</option>}
        </select>
        <label>
          <Icon name="search" size={16} />
          <input
            aria-label={t.searchTool}
            type="search"
            enterKeyHint="search"
            placeholder={t.searchTool}
            value={studio.search}
            onChange={(e) => filter('all', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                filter('all')
                e.currentTarget.blur()
              }
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          {studio.search && (
            <button aria-label={t.clearFilter} onClick={() => filter('all')}>
              <Icon name="close" size={16} />
            </button>
          )}
        </label>
      </div>
      {!studio.search && (
        <div className="part-dock">
          {commands(g).map((a) => (
            <button
              type="button"
              key={a.id}
              className={'tool-sign sign-' + a.id + (a.id === 'area' ? ' area-trigger' : '')}
              aria-label={a.label}
              title={a.label + (a.key ? ' (' + a.key + ')' : '')}
              aria-haspopup={a.id === 'sets' ? 'dialog' : undefined}
              onClick={a.run}
            >
              <Icon name={a.icon} size={19} />
              <span>{a.short}</span>
            </button>
          ))}
        </div>
      )}
      {max && <p>{t.courseLimit}</p>}
      {!all.length && (
        <div className="empty-shelf">
          <p>{t.emptySearch}</p>
          <button className="secondary" onClick={() => filter('all')}>
            {t.clearFilter}
          </button>
        </div>
      )}
      {all.map(({ title, tools }) => (
        <section key={title}>
          <h3>
            {title}
            <span>{tools.length}</span>
          </h3>
          <div className="pieces">
            {tools.map((tool) => {
              const label = nameOf(t, tool)
              return (
                <button
                  type="button"
                  className="part-btn"
                  key={tool}
                  aria-label={label}
                  title={label + (isScenery(tool) || tool === 'island' ? ' · ' + t.sceneryOnly : '')}
                  draggable
                  disabled={max && (isScenery(tool) || !uniqueMarker(tool))}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-putt', tool)
                    e.dataTransfer.effectAllowed = 'copy'
                    studio.dragTool(tool)
                  }}
                  onDragEnd={() => studio.dragTool()}
                  aria-pressed={studio.tool === tool}
                  onClick={() => studio.selectTool(tool)}
                >
                  <PiecePreview tool={tool} />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
