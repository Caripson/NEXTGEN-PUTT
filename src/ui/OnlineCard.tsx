import { useState } from 'react'
import { originals } from '../course/catalog'
import type { Game } from '../game'
import type { Language } from '../lang/en'
import { totals, type Series } from '../online/series'
import type { Table } from '../online/protocol'
import { Icon } from './Icon'

export function holesText(t: Language, n: number) {
  return n + ' ' + (n === 1 ? t.reels.hole : t.reels.holes)
}

export function teeText(t: Language, series: Series, index = series.index) {
  const count = series.holes.length
  return index < count
    ? t.hole + ' ' + (index + 1) + '/' + count
    : t.playoff + ' ' + (index - count + 1)
}

export function standings(table: Table, series: Series) {
  return totals(series)
    .map((score, i) => ({ score, i, player: table.players[i] }))
    .sort((a, b) => Number(a.player.left) - Number(b.player.left) || a.score - b.score)
}

/** The server can already know the final score during the last putt.
 * Don't reveal it in the card until that shot has played out locally. */
export function OnlineCard({ g, close }: { g: Game; close?: () => void }) {
  const table = g.online!.table!
  const series = table.series!
  const t = g.lang
  const [offset, setOffset] = useState(series.index >= 9 && series.holes.length === 18 ? 9 : 0)
  const scores = close ? series.scores.slice(0, series.index) : series.scores
  const rows = standings(table, { ...series, scores })
  const leaders = rows.filter((row) => !row.player.left && row.score === rows[0].score)
  const holes = series.holes.map((id) => originals.find((hole) => hole.id === id)!)
  const nine = holes.slice(offset, offset + 9)
  const par = holes.slice(0, scores.length).reduce((sum, hole) => sum + hole.par, 0)
  const current = (col: number) => col + offset === series.index || undefined
  return (
    <section className="club-card-scores">
      <div className="club-card-head">
        <h2>{t.score}</h2>
        {holes.length === 18 && (
          <div className="club-segments" role="group" aria-label={t.hole}>
            {[0, 9].map((start) => (
              <button key={start} aria-pressed={offset === start} onClick={() => setOffset(start)}>
                {start + 1}–{start + 9}
              </button>
            ))}
          </div>
        )}
        {close && (
          <button className="club-card-close" aria-label={t.close} onClick={close}>
            <Icon name="close" size={19} />
          </button>
        )}
      </div>
      <table aria-label={t.score}>
        <thead>
          <tr>
            <th scope="col">{t.hole}</th>
            {nine.map((hole, j) => (
              <th scope="col" key={hole.id} title={hole.name} data-current={current(j)}>
                {offset + j + 1}
              </th>
            ))}
            <th scope="col" aria-label={t.total} title={t.total}>
              Σ
            </th>
          </tr>
          <tr>
            <th scope="row">{t.par}</th>
            {nine.map((hole, j) => (
              <td key={hole.id} data-current={current(j)}>
                {hole.par}
              </td>
            ))}
            <td>{par || '–'}</td>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ score, i, player }) => (
            <tr
              key={i}
              data-leader={(!!scores.length && !player.left && score === rows[0].score) || undefined}
              data-left={player.left || undefined}
            >
              <th scope="row" title={player.name}>
                {i === table.you && <i aria-label={t.online.you} />}
                <bdi>{player.name}</bdi>
              </th>
              {nine.map((hole, j) => {
                const entry = scores[j + offset]?.[i]
                return (
                  <td key={hole.id} data-current={current(j)} title={entry?.max ? t.max : undefined}>
                    {entry?.strokes ?? '·'}
                  </td>
                )
              })}
              <td>{player.left ? '–' : score || '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {scores.length > 0 && (
        <div className="club-card-note">
          <span>
            {t.online.after} {holesText(t, scores.length)}
          </span>
          <strong>
            <Icon name="flag" size={14} />
            {leaders.length === 1 ? (
              <>
                <bdi>{leaders[0].player.name}</bdi> {t.online.leader}
              </>
            ) : scores.length === holes.length ? (
              t.online.tied
            ) : (
              t.online.level
            )}
          </strong>
        </div>
      )}
    </section>
  )
}
