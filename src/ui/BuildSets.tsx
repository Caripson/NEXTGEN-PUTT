import { useState } from 'react'
import { localTitle, MAX_PARTS } from '../course/format'
import { customOrigin, exampleNames, exampleSet, type Assembly } from '../editor/sets'
import { exportFile } from '../storage/courses'
import type { Game } from '../game'
import { Icon } from './Icon'
import { Modal } from './Modal'
import './groups.css'

const thumbnails = import.meta.glob<string>('./sets/*.webp', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})

export function SaveSet({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.selection
  const [name, setName] = useState<string>()
  const [busy, setBusy] = useState(false)
  const dismiss = () => setName(undefined)
  const title = name && localTitle(name, '')
  const save = async () => {
    if (busy || !title) return
    setBusy(true)
    const result = await g.library.saveSet(title, d.hole, d.group)
    if (result === false) g.storageError = true
    dismiss()
    setBusy(false)
    s.setsOpen = true
    s.invalidate()
  }
  return (
    <>
      <button
        className="secondary save-set"
        disabled={!d.ids.length}
        aria-haspopup="dialog"
        onClick={() => setName((d.hole.name + ' · ' + (g.library.sets.length + 1)).slice(0, 64))}
      >
        <Icon name="save" size={18} />
        {b.save}
      </button>
      {name !== undefined && (
        <Modal label={b.save} dismiss={dismiss}>
          <form
            className="panel store-set"
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            <h2>{b.save}</h2>
            <p>{b.later}</p>
            <label>
              {b.title}
              <input
                type="text"
                data-initial-focus=""
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={(e) => e.target.select()}
                maxLength={64}
              />
            </label>
            <div>
              <button type="button" className="secondary" onClick={dismiss}>
                {t.cancel}
              </button>
              <button type="submit" className="primary" disabled={!title || busy}>
                {b.confirm}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}

export function BuildSets({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    b = t.selection
  const [remove, ask] = useState<string>()
  const [error, setError] = useState('')
  const close = () => {
    s.setsOpen = false
    s.invalidate()
  }
  const list = g.library.sets
  const selected = list.find((v) => v.id === remove)
  const tile = (set: Assembly, src: string) => {
    const parts = set.parts.filter(
      (p) => !['cup', 'tee'].includes(p.kind) || !d.hole.parts.some((q) => q.kind === p.kind),
    )
    const play = parts.some((p) => p.kind !== 'decor')
    const disabled = d.hole.parts.length + parts.length > MAX_PARTS || !parts.length
    return (
      <button
        type="button"
        className="set-tile"
        aria-label={set.name}
        onClick={() => s.chooseSet({ ...set, parts })}
        disabled={disabled}
      >
        <img alt="" src={src} draggable={false} loading="lazy" decoding="async" />
        <strong>{set.name}</strong>
        <small data-play={play}>
          {disabled
            ? parts.length
              ? b.max
              : b.markers
            : (play ? b.physics : b.scenery) + ' · ' + parts.length}
        </small>
      </button>
    )
  }
  return (
    <Modal label={b.sets} dismiss={close}>
      <section className="panel kits">
        <header>
          <h2>{b.sets}</h2>
          <button className="studio-btn" onClick={close} aria-label={t.close} data-initial-focus="">
            <Icon name="close" />
          </button>
        </header>
        <div className="kit-scroll">
          <p>
            {b.setsHint} {b.markers}
          </p>
          {error && <p role="alert">{error}</p>}
          {list.length > 0 && (
            <>
              <h3>{b.saved}</h3>
              <div className="kit-grid">
                {list.map(({ id, hole, thumbnail }) => (
                  <div key={id} className="custom-set">
                    {tile(
                      { name: hole.name, parts: hole.parts, origin: customOrigin(hole.parts) },
                      thumbnail,
                    )}
                    <div>
                      <button
                        aria-label={t.saveFile + ' ' + hole.name}
                        onClick={() => {
                          try {
                            exportFile([hole])
                          } catch {
                            setError(t.invalidFile)
                          }
                        }}
                      >
                        <Icon name="download" size={17} />
                      </button>
                      <button aria-label={t.remove + ' ' + hole.name} onClick={() => ask(id)}>
                        <Icon name="trash" size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          <h3>{b.collection}</h3>
          <div className="kit-grid">
            {exampleNames.map((id) => (
              <div key={id}>
                {tile(exampleSet(id, b.examples[id]), thumbnails['./sets/' + id + '.webp'])}
              </div>
            ))}
          </div>
        </div>
      </section>
      {selected && (
        <Modal label={t.confirmDelete} confirm dismiss={() => ask(undefined)}>
          <section className="panel store-set">
            <h2>{t.confirmDelete}</h2>
            <p>{selected.hole.name}</p>
            <div>
              <button className="secondary" data-initial-focus="" onClick={() => ask(undefined)}>
                {t.cancel}
              </button>
              <button
                className="primary"
                onClick={() => {
                  void g.library.removeSet(selected.id)
                  ask(undefined)
                  s.invalidate()
                }}
              >
                {t.remove}
              </button>
            </div>
          </section>
        </Modal>
      )}
    </Modal>
  )
}
