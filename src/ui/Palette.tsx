import { isMovingTool } from '../course/obstacles'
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
      : sections(t, studio.shelf, studio.search)
  function filter(group: Shelf | 'recent', query = '') {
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
          onChange={(e) => filter(e.target.value as Shelf | 'recent')}
        >
          {shelves.map((key) => (
            <option key={key} value={key}>
              {t.collections[key]}
            </option>
          ))}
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
      {!max && !studio.search && (studio.shelf === 'all' || studio.shelf === 'track') && (
        <div className="palette-actions">
          <button type="button" className="draw-trigger" onClick={() => studio.startPath()}>
            <Icon name="route" size={21} />
            {studio.d.hole.parts.some((p) => p.kind === 'cup' || p.kind === 'tee')
              ? t.draw.strip
              : t.draw.title}
            <Icon name="chevron" size={16} />
          </button>
          <button type="button" className="area-trigger" onClick={() => studio.startSculpt()}>
            <Icon name="contour" size={19} />
            {t.sculpt.title}
          </button>
          <button
            type="button"
            className="sets-trigger"
            aria-haspopup="dialog"
            onClick={() => {
              studio.setsOpen = true
              studio.invalidate()
            }}
          >
            <Icon name="stacks" size={18} />
            {t.selection.sets}
          </button>
        </div>
      )}
      {!studio.search && (
        <div className="quick-tools">
          <button type="button" className="paint-trigger" onClick={() => studio.startLandscape()}>
            <Icon name="brush" size={18} />
            {t.paint.title}
          </button>
          {studio.d.hole.parts.some((p) => p.kind === 'tee') && (
            <button type="button" className="lab-trigger" onClick={() => studio.startLab()}>
              <Icon name="trajectory" size={21} />
              {t.lab.title}
            </button>
          )}
        </div>
      )}
      {!studio.search && studio.d.course.faces.length > 0 && (
        <div className="probe-row">
          <button type="button" className="probe-trigger" onClick={() => studio.startSurvey()}>
            <Icon name="section" size={18} />
            {t.survey.title}
          </button>
          {studio.d.hole.parts.some((p) => p.kind === 'tee') && (
            <button
              type="button"
              className="probe-trigger"
              title={t.survey.tee}
              aria-label={t.survey.tee}
              onClick={() => studio.startSurvey(true)}
            >
              <Icon name="camera" size={20} />
            </button>
          )}
        </div>
      )}
      {!studio.search && studio.d.hole.parts.some((p) => isMovingTool(p.kind)) && (
        <button type="button" className="timing-trigger" onClick={() => studio.startTiming()}>
          <Icon name="clock" size={18} />
          {t.timing.title}
        </button>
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
