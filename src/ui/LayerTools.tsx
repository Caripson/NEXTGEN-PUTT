import { useLayoutEffect, useRef, useState } from 'react'
import { LAYER_NAME, type Part } from '../course/model'
import { layers, layerName, sharedLayer } from '../editor/layers'
import { nameOf, toolOf } from '../editor/palette'
import type { Game } from '../game'
import { Icon } from './Icon'
import { PiecePreview } from './PiecePreview'
import { SetActions } from './GroupInspector'
import './layerTools.css'

/** One shared control in Properties and Layers. A layer belongs to this
 * hole. A saved kit is the separate, reusable copy in the local library. */
export function LayerTools({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    b = g.lang.layer
  const parts = d.group
  if (!parts.length) return null
  const name = sharedLayer(parts)
  const lock = parts.some((p) => p.locked)
  const label = lock ? b.unlock : b.lock
  const groups = layers(d.hole.parts)
  const siblings = name ? groups.get(name) : undefined
  const action = name ? b.assignment : b.create
  const complete = siblings && siblings.length === parts.length
  return (
    <section className="layer-actions" aria-label={b.title}>
      <div>
        <button
          type="button"
          className="layer-assign"
          aria-label={action}
          aria-expanded={s.layerNameOpen}
          title={action + ' · Ctrl / ⌘ G'}
          onClick={() => {
            s.layerNameOpen = !s.layerNameOpen
            s.invalidate()
          }}
        >
          <Icon name="layers" size={18} />
          <span>{name ?? action}</span>
          <Icon name={s.layerNameOpen ? 'up' : 'down'} size={15} />
        </button>
        {siblings && !complete && (
          <button
            className="layer-all"
            type="button"
            title={b.select + ' · ' + name}
            aria-label={b.select + ' · ' + name}
            onClick={() => s.selectLayer(siblings)}
          >
            <Icon name="multi" size={15} />
            {siblings.length}
          </button>
        )}
        <button
          type="button"
          className="layer-lock"
          data-locked={lock}
          aria-label={label}
          title={label + ' · Ctrl / ⌘ ⇧ G'}
          onClick={() => d.lock(!lock)}
        >
          <Icon name={lock ? 'lock' : 'unlock'} size={17} />
        </button>
      </div>
      {s.layerNameOpen && (
        <Naming
          key={d.ids.join('/') + '|' + (name ?? '')}
          g={g}
          groups={groups}
          name={name}
          parts={parts}
        />
      )}
    </section>
  )
}

function Naming({
  g,
  groups,
  name,
  parts,
}: {
  g: Game
  groups: Map<string, Part[]>
  name?: string
  parts: Part[]
}) {
  const s = g.studio!,
    d = s.d,
    b = g.lang.layer
  const input = useRef<HTMLInputElement>(null)
  const [text, set] = useState(name ?? '')
  const valid = layerName(text)
  const previous = !!valid && groups.has(valid) && valid !== name
  const done = () => {
    s.layerNameOpen = false
    s.invalidate()
  }
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true })
    input.current?.select()
    input.current?.closest('section')?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <form
      className="name-layer"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          done()
        }
      }}
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        d.assignLayer(valid)
        done()
      }}
    >
      <input
        ref={input}
        aria-label={b.label}
        placeholder={b.placeholder}
        maxLength={LAYER_NAME}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      {text && !valid && <p role="alert">{b.denied}</p>}
      {groups.size > 0 && (
        <select
          aria-label={b.existing}
          value={groups.has(valid) ? valid : ''}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">{b.existing}</option>
          {[...groups].map(([n, items]) => (
            <option key={n} value={n}>
              {n} · {items.length}
            </option>
          ))}
        </select>
      )}
      <button className="primary" type="submit" disabled={!valid || valid === name}>
        {previous ? b.repeated : b.save}
      </button>
      {parts.some((p) => p.layer) && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            d.assignLayer('')
            done()
          }}
        >
          {b.remove}
        </button>
      )}
      <p>{b.explanation}</p>
    </form>
  )
}

export function Protected({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.layer
  const locked = d.group.filter((p) => p.locked)
  const free = d.group.filter((p) => !p.locked)
  return (
    <>
      <div className="layer-protected">
        <strong>
          <Icon name="lock" size={18} /> {b.locked} · {locked.length}/{d.ids.length}
        </strong>
        <p>{b.hint}</p>
        <button type="button" className="secondary" onClick={() => d.lock(false)}>
          {b.unlock}
        </button>
        {!!free.length && (
          <button
            type="button"
            className="secondary"
            onClick={() => d.selectMany(free.map((p) => p.id))}
          >
            {b.only}
          </button>
        )}
        {locked.slice(0, 4).map((p) => (
          <div className="piece-title" key={p.id}>
            <PiecePreview tool={toolOf(p)} />
            <span>
              <b>{nameOf(t, toolOf(p))}</b>
              <small>
                X {+p.x.toFixed(2)} · Z {+p.z.toFixed(2)} · Y {+p.y.toFixed(2)}
              </small>
            </span>
          </div>
        ))}
        <button type="button" className="secondary" onClick={() => s.activate('layers')}>
          {t.selection.layers}
        </button>
      </div>
      <SetActions g={g} />
    </>
  )
}

export function LayerGroups({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    b = g.lang.layer
  const entries = [...layers(d.hole.parts)]
  if (!entries.length) return null
  return (
    <section className="layer-names" aria-label={b.title}>
      <h3>
        {b.title} · {entries.length}
      </h3>
      {entries.map(([name, group]) => {
        const locked = group.every((p) => p.locked)
        const lock = (locked ? b.unlockLayer : b.lockLayer) + ' · ' + name
        const label = b.select + ' · ' + name
        const hidden = s.visibility.hidden(name)
        const eye = (hidden ? b.show : b.hide) + ' · ' + name
        return (
          <div key={name}>
            <button type="button" title={label} aria-label={label} onClick={() => s.selectLayer(group)}>
              <Icon name="layers" size={18} />
              <span>{name}</span>
              <small>{group.length}</small>
            </button>
            <button
              type="button"
              aria-label={eye}
              title={eye}
              aria-pressed={hidden}
              onClick={() => s.toggleLayer(name)}
            >
              <Icon name={hidden ? 'eyeOff' : 'eye'} size={18} />
            </button>
            <button
              type="button"
              aria-label={lock}
              title={lock}
              data-locked={locked}
              onClick={() =>
                d.lock(
                  !locked,
                  group.map((p) => p.id),
                )
              }
            >
              <Icon name={locked ? 'lock' : 'unlock'} size={16} />
            </button>
            <button
              type="button"
              aria-label={b.focus + ' · ' + name}
              title={b.focus}
              onClick={() => s.selectLayer(group, true)}
            >
              <Icon name="focus" size={17} />
            </button>
          </div>
        )
      })}
      {!!s.visibility.size && (
        <button type="button" className="secondary" onClick={() => s.toggleLayer()}>
          {b.showAll}
        </button>
      )}
      <p>{b.reveal}</p>
    </section>
  )
}
