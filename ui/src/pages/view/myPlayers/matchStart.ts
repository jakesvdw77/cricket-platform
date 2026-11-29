import type { MyMatchSummaryDto } from '../../../api/myPlayersApi'
import { localDate } from './leagueFormat'

// docs/specs/162: the start of a match and the player's next one, shared by the scoreboard ticker (tickerSources/upcomingSource.ts) and
// the Hub Home Next Match card. Pure; no React.
export interface MatchStart {
  start: Date
  timed: boolean
}

// The start of a match: its date and time, or (no time set) the end of its day, with no countdown.
export function startOf(row: MyMatchSummaryDto): MatchStart | null {
  const day = localDate(row.date)
  if (!day) return null
  const time = /^(\d{2}):(\d{2})/.exec(row.time ?? '')
  if (!time) return { start: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59), timed: false }
  return { start: new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(time[1]), Number(time[2])), timed: true }
}

// The earliest of the player's own upcoming matches that has not started (a started match is live, or recent). No time window.
export function nextUpcomingMatch(upcoming: MyMatchSummaryDto[] | undefined, now: Date): { row: MyMatchSummaryDto; when: MatchStart } | null {
  const found = (upcoming ?? [])
    .filter((row) => row.mine && row.phase === 'UPCOMING')
    .map((row) => ({ row, when: startOf(row) }))
    .filter((entry): entry is { row: MyMatchSummaryDto; when: MatchStart } => entry.when !== null && entry.when.start.getTime() > now.getTime())
    .sort((a, b) => a.when.start.getTime() - b.when.start.getTime())
  return found[0] ?? null
}
