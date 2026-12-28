import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isScenery } from '../course/objects'
import { groupOf, nameOf, sections, shelves, type Shelf, type Tool } from '../editor/palette'
import type { Scene } from '../editor/scenes'
import type { Language } from '../lang/en'
import { PiecePreview, tip } from '../ui/PiecePreview'
import { Icon } from '../ui/Icon'
import type { WelcomeText } from './content/sv'
import { play, repo } from './shared'
import './parts.css'

const featured: Record<Scene, Tool> = { temple: 'pyramidGate', keep: 'castleGate', lagoon: 'cave' }
interface Props {
  t: WelcomeText
  game: Language
  lang: string
  scene: Scene
  close: () => void
}

export default function Parts({ t, game, scene, close, lang }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [query, search] = useState('')
  const [shelf, filter] = useState<Shelf>('all')
  const [current, select] = useState<Tool>(featured[scene])
  const groups = sections(game, shelf, query)
  const visible = groups.flatMap((s) => s.tools)
  const tool = visible.includes(current) ? current : visible[0]
  const category = tool ? groupOf(tool) : 'all'
  const source =
    tool === 'island'
      ? 'course/landform.ts'
      : tool && isScenery(tool)
        ? 'course/objects.ts'
        : category === 'track'
          ? 'course/geometry.ts'
          : 'course/obstacles.ts'
  function update(group: Shelf, value = '') {
    filter(group)
    search(value)
    if (sheet.current) sheet.current.scrollTop = 0
  }
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    const doc = document.documentElement
    const overflow = doc.style.overflow
    doc.style.overflow = 'hidden'
    return () => {
      doc.style.overflow = overflow
      el.close()
    }
  }, [])
  return createPortal(
    <dialog
      className="kit"
      ref={dialog}
      onCancel={close}
      aria-labelledby="kit-title"
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="kit-body">
        <header>
          <h2 id="kit-title">
            {t.catalogue} <span>{visible.length}</span>
          </h2>
          <button onClick={close} aria-label={game.close}>
            <Icon name="close" />
          </button>
        </header>
        <div className="kit-filters">
          <select
            value={shelf}
            aria-label={game.category}
            onChange={(e) => update(e.target.value as Shelf)}
          >
            {shelves.map((key) => (
              <option key={key} value={key}>
                {game.collections[key]}
              </option>
            ))}
          </select>
          <label>
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder={game.searchTool}
              enterKeyHint="search"
              aria-label={game.searchTool}
              value={query}
              onChange={(e) => update('all', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
          </label>
        </div>
        <div className="kit-shelf" data-quick={shelf === 'all' && !query.trim()} ref={sheet}>
          {!groups.length && (
            <div className="kit-empty">
              <p>{game.emptySearch}</p>
              <button onClick={() => update('all')}>{game.clearFilter}</button>
            </div>
          )}
          {groups.map(({ title, tools }) => (
            <section key={title}>
              <h3>{title}</h3>
              <div className="kit-grid">
                {tools.map((id) => (
                  <button key={id} aria-pressed={id === tool} onClick={() => select(id)}>
                    <PiecePreview tool={id} />
                    {nameOf(game, id)}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        {tool && (
          <aside aria-live="polite">
            <PiecePreview tool={tool} />
            <div className="kit-description">
              <div className="kit-kind">
                {tool === 'island' || isScenery(tool)
                  ? game.sceneryOnly
                  : category === 'track'
                    ? game.trackParts
                    : game.physical}
              </div>
              <h3>{nameOf(game, tool)}</h3>
              <p>{tip(tool, lang, game.sceneryOnly)}</p>
            </div>
            <div className="kit-next">
              <a className="action" href={play + '?studio=' + scene + '&tool=' + tool}>
                {t.select} {game.scenes[scene]} <Icon name="arrow" size={16} />
              </a>
              <a className="kit-source" href={repo + '/blob/main/src/' + source}>
                {t.toolCode} · <code>{tool}</code>
                <Icon name="arrow" size={15} />
              </a>
            </div>
          </aside>
        )}
      </div>
    </dialog>,
    document.body,
  )
}
