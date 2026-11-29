import type { MyResultRow } from '../../../api/meResultsApi'
import { dayOf } from './tickerSources/sourceUtils'

// docs/specs/162 rule 11: when this device last showed the player's Home, kept in localStorage like the other `hub:` flags (hubPreferences.ts):
// an ISO instant, never sent to the server. A missing, unreadable or corrupt value means "no anchor": no "N new" figure, never a count of everything.
const keyFor = (playerKey: string) => `hub:home:lastVisit:${playerKey}`

export function readLastVisit(playerKey: string): string | null {
  try {
    const value = window.localStorage.getItem(keyFor(playerKey))
    return value && !Number.isNaN(new Date(value).getTime()) ? value : null
  } catch {
    return null
  }
}

export function writeLastVisit(playerKey: string, now: Date = new Date()): void {
  try {
    window.localStorage.setItem(keyFor(playerKey), now.toISOString())
  } catch {
    // Storage unavailable: no anchor next time, so no "new" figure.
  }
}

// The results whose match day is after the anchor's day (the Hub results read carries a match date and no published time). No anchor is 0.
export function countNewResults(rows: Pick<MyResultRow, 'matchDate'>[] | undefined, anchor: string | null | undefined): number {
  if (!anchor) return 0
  const since = new Date(anchor)
  if (Number.isNaN(since.getTime())) return 0
  const sinceDay = new Date(since.getFullYear(), since.getMonth(), since.getDate()).getTime()
  return (rows ?? []).filter((row) => {
    const day = dayOf(row.matchDate)
    return day !== null && day.getTime() > sinceDay
  }).length
}
