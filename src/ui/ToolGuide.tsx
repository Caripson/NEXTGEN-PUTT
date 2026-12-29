import { useEffect, useRef, useState } from 'react'
import { MAX_PARTS } from '../course/format'
import { catalogue, groupOf, nameOf, simplify, type Tool } from '../editor/palette'
import type { Game } from '../game'
import { commands } from './commands'
import { PiecePreview, tip } from './PiecePreview'
import { Modal } from './Modal'
import { Icon } from './Icon'
import './tools.css'

type Tab = 'all' | 'parts' | 'favorite' | 'keys'
const shortcuts = [
  '← ↑ ↓ →',
  '⇧ + ← ↑ ↓ →',
  'R',
  '⇧ R',
  '⌘ / Ctrl A',
  '⌘ / Ctrl C · V',
  '⌘ / Ctrl D',
  '⌘ / Ctrl Z · ⇧ Z',
  'Esc',
  '← ↑ ↓ → · ⇧',
  'N · ⇧ N',
  'Home · Enter',
]

export function ToolGuide({
  g,
  dismiss,
  keyboard,
}: {
  g: Game
  dismiss: () => void
  keyboard: boolean
}) {
  const s = g.studio!,
    t = g.lang,
    k = t.tools
  const full = s.d.hole.parts.length >= MAX_PARTS
  const [query, search] = useState('')
  const [tab, select] = useState<Tab>('all')
  const [focus, mark] = useState(0)
  const body = useRef<HTMLDivElement>(null)
  const term = simplify(query)
  const match = (...words: string[]) =>
    term.split(/\s+/).every((word) => simplify(words.join(' ')).includes(word))
  const actions =
    tab === 'all' ? commands(g, true).filter((a) => match(a.label, a.tip, a.key ?? '')) : []
  const names = tab === 'favorite' ? s.rack.pins : catalogue
  const parts =
    tab === 'keys' || (tab === 'all' && !term)
      ? []
      : names.filter((tool) =>
          match(
            tool,
            nameOf(t, tool),
            t.collections[groupOf(tool)],
            tip(tool, g.prefs.language, t.sceneryOnly),
          ),
        )
  const count = actions.length + parts.length
  const current = Math.min(focus, count - 1)
  const reset = (value: Tab, text = '') => {
    mark(0)
    select(value)
    search(text)
    if (body.current) body.current.scrollTop = 0
  }
  const choose = (tool: Tool) => {
    dismiss()
    s.clearTool()
    s.selectTool(tool)
    if (keyboard) requestAnimationFrame(() => s.surface?.focus({ preventScroll: true }))
  }
  useEffect(() => {
    body.current?.querySelector('[data-active=true]')?.scrollIntoView({ block: 'nearest' })
  }, [current, term, tab])
  return (
    <Modal label={k.title} dismiss={dismiss}>
      <section className="panel tool-guide">
        <header>
          <div>
            <small>Course Studio · ⌘ / Ctrl K</small>
            <h2>{k.title}</h2>
          </div>
          <button
            className="round secondary"
            data-initial-focus={keyboard ? undefined : true}
            aria-label={t.close}
            onClick={dismiss}
          >
            <Icon name="close" />
          </button>
        </header>
        <nav>
          {(['all', 'parts', 'favorite', 'keys'] as const).map((id, i) => (
            <button key={id} aria-pressed={tab === id} onClick={() => reset(id)}>
              {[k.all, t.parts, k.favorite, k.keys][i]}
            </button>
          ))}
        </nav>
        {tab !== 'keys' && (
          <label className="guide-search">
            <Icon name="search" size={18} />
            <input
              aria-label={k.search}
              type="search"
              placeholder={k.search}
              data-initial-focus={keyboard ? true : undefined}
              value={query}
              onChange={(e) => reset(tab, e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  if (count) mark((current + (e.key === 'ArrowDown' ? 1 : -1) + count) % count)
                }
                if (e.key === 'Enter') {
                  e.preventDefault()
                  body.current?.querySelector<HTMLButtonElement>('[data-active=true]')?.click()
                }
              }}
            />
            {term && (
              <button aria-label={t.clearFilter} onClick={() => reset(tab)}>
                <Icon name="close" size={16} />
              </button>
            )}
          </label>
        )}
        <div className="guide-list" ref={body}>
          {tab === 'keys' ? (
            <>
              {commands(g, true)
                .filter((a) => a.key)
                .map((a) => (
                  <div className="guide-key" key={a.id}>
                    <span>{a.label}</span>
                    <kbd>{a.key}</kbd>
                  </div>
                ))}
              {shortcuts.map((keys, i) => (
                <div className="guide-key" key={keys}>
                  <span>{k.hints[i]}</span>
                  <kbd>{keys}</kbd>
                </div>
              ))}
            </>
          ) : (
            <>
              {!count && (
                <p role="status">{tab === 'favorite' && !s.rack.pins.length ? k.empty : k.none}</p>
              )}
              {actions.map((a, i) => (
                <button
                  className="guide-action"
                  key={a.id}
                  aria-label={a.label}
                  data-active={current === i}
                  disabled={!a.run}
                  onClick={() => {
                    dismiss()
                    a.run?.()
                  }}
                >
                  <span className={'tool-sign sign-' + a.id}>
                    <Icon name={a.icon} size={22} />
                  </span>
                  <span>
                    <strong>{a.label}</strong>
                    <small>{a.tip}</small>
                  </span>
                  {a.key ? <kbd>{a.key}</kbd> : <Icon name="chevron" size={15} />}
                </button>
              ))}
              {parts.map((p, i) => {
                const pinned = s.rack.pins.includes(p)
                const label = nameOf(t, p)
                const marker = p === 'cup' || p === 'tee'
                return (
                  <div key={p} className="guide-part">
                    <button
                      className="guide-action"
                      aria-label={label}
                      data-active={current === i + actions.length}
                      disabled={full && !marker}
                      onClick={() => choose(p)}
                    >
                      <PiecePreview tool={p} />
                      <span>
                        <strong>{label}</strong>
                        <small>{tip(p, g.prefs.language, t.sceneryOnly)}</small>
                      </span>
                    </button>
                    <button
                      className="pin-guide"
                      aria-label={(pinned ? k.unpin : k.pin) + ' · ' + label}
                      aria-pressed={pinned}
                      onClick={() => s.togglePin(p)}
                    >
                      <Icon name="star" size={20} />
                    </button>
                  </div>
                )
              })}
            </>
          )}
        </div>
      </section>
    </Modal>
  )
}
