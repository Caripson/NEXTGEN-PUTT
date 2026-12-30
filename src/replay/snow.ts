import type { Hole } from '../course/model'
import { weatherFor } from '../course/weather'
import type { Round } from '../rules/match'
import type { Archive } from './archive'
import type { Flight, Positions } from './flight'
import type { Playback } from './timeline'

/** Only the last stroke is in progress. Never include a future stroke when
 * seeking through a match, even if it has already been played live. */
export interface SnowFrame {
  paths: readonly Positions[]
  cursor: number
}

// Replay only compatible shots from this chapter. The same layout may
// occur more than once in a match, and older shots may be stored compressed.
function recorded(archive: Archive, id: string, index: number, hole: Hole, through: number) {
  const paths: Positions[] = []
  const reel = archive.match(id)
  if (!reel) return paths
  const layout = JSON.stringify(hole)
  for (const prior of reel.clips) {
    if (prior.serial > through || prior.holeIndex !== index || JSON.stringify(prior.hole) !== layout)
      continue
    const shot = archive.playable(prior)
    if (shot) paths.push(shot)
  }
  return paths
}

export class SnowHistory {
  private holes = new WeakMap<Round, { index: number; paths: Positions[] }>()
  private replays = new WeakMap<Playback, Positions[]>()

  // Keep the XYZ samples for this hole outside the renderer. A camera cut,
  // instant replay or rebuilt scene can then recover the same impressions.
  begin(round: Round, flight: Flight) {
    if (weatherFor(round.holes[round.index].conditions) !== 'snow') return
    const hole = this.holes.get(round)
    if (hole?.index === round.index) hole.paths.push(flight)
    else this.holes.set(round, { index: round.index, paths: [flight] })
  }

  resume(round: Round, saved: Round, archive: Archive) {
    const { id, index, holes, serial, pending } = saved
    if (round.index !== index || weatherFor(holes[index].conditions) !== 'snow') return
    // The pending stroke restarts from its lie. Its Flight may already be
    // underway when IndexedDB finishes loading the earlier shots.
    const paths = recorded(archive, id, index, holes[index], pending ? serial - 1 : serial)
    if (!paths.length) return
    const live = this.holes.get(round)
    if (live?.index === index) paths.push(...live.paths)
    this.holes.set(round, { index, paths })
  }

  live(round: Round, cursor?: number): SnowFrame | undefined {
    const hole = this.holes.get(round)
    if (hole?.index !== round.index) return
    return { paths: hole.paths, cursor: cursor ?? hole.paths[hole.paths.length - 1].length }
  }

  replay(player: Playback, archive: Archive, round?: Round): SnowFrame | undefined {
    const { clip, cursor } = player
    if (weatherFor(clip.hole.conditions) !== 'snow') return
    if (player.instant && round) return this.live(round, cursor)
    let paths = this.replays.get(player)
    if (!paths) {
      paths =
        clip.holeIndex === undefined
          ? []
          : recorded(archive, clip.roundId, clip.holeIndex, clip.hole, clip.serial - 1)
      paths.push(clip)
      this.replays.set(player, paths)
    }
    return { paths, cursor }
  }
}
