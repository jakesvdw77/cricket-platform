import type { TeamManagerKind } from '../../../../api/teamManagerAssignmentApi'
import type { TeamManagerMatchSummaryDto, TeamManagerPlayerDto } from '../../../../api/teamManagerApi'
import { triggerDownload } from '../../../../utils/triggerDownload'
import { timeLabel, todayIso } from '../../myPlayers/leagueFormat'
import { dayLabel } from '../../myPlayers/matchFormat'

// docs/specs/164 (Team Manager Hub view): pure formatting helpers for the Team Manager pages. No React.

// The Team Manager console's base route (TeamManagerPage lives under it; kept here so pages need not import the shell).
export const TEAM_MANAGER_HOME = '/account/team-manager'

export const KIND_LABELS: Record<TeamManagerKind, string> = { MATCH: 'On The Day', SEASON: 'Season', LEAGUE: 'League' }

export const matchTitleText = (home: string, away: string): string => `${home} v ${away}`

// "Sat 5 Dec · 09:00" (the time is left off when the match has none).
export function whenText(date: string, time?: string | null): string {
  return [dayLabel(date), timeLabel(time)].filter(Boolean).join(' · ')
}

// "Sun 6 Dec, 09:00" from an ISO instant, in the browser's zone for now (a per-club zone is a known later fix). Empty for a missing or bad value.
export function accessEndsText(instant: string | null | undefined): string {
  if (!instant) return ''
  const when = new Date(instant)
  if (Number.isNaN(when.getTime())) return ''
  const day = when.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${day}, ${time}`
}

export const fullName = (player: Pick<TeamManagerPlayerDto, 'firstName' | 'lastName'>): string => `${player.firstName} ${player.lastName}`.trim()

export function samePlayer(a: TeamManagerPlayerDto | null | undefined, b: TeamManagerPlayerDto | null | undefined): boolean {
  return Boolean(a && b && a.firstName === b.firstName && a.lastName === b.lastName && (a.shirtNumber ?? null) === (b.shirtNumber ?? null))
}

// Any row with a date and a time (the team manager's and the match scorer's summaries).
type DatedRow = { date: string; time?: string | null }

export interface MatchGroups<T extends DatedRow = TeamManagerMatchSummaryDto> {
  today: T[]
  upcoming: T[]
  recent: T[]
}

const stamp = (row: DatedRow) => `${row.date.slice(0, 10)}T${timeLabel(row.time) || '00:00'}`

// Today (the match date is today), Upcoming (later, soonest first), Recent (earlier but still inside the access window, newest first).
export function groupMatches<T extends DatedRow>(rows: T[], now: Date = new Date()): MatchGroups<T> {
  const today = todayIso(now)
  const groups: MatchGroups<T> = { today: [], upcoming: [], recent: [] }
  for (const row of rows) {
    const date = row.date.slice(0, 10)
    if (date === today) groups.today.push(row)
    else if (date > today) groups.upcoming.push(row)
    else groups.recent.push(row)
  }
  groups.today.sort((a, b) => stamp(a).localeCompare(stamp(b)))
  groups.upcoming.sort((a, b) => stamp(a).localeCompare(stamp(b)))
  groups.recent.sort((a, b) => stamp(b).localeCompare(stamp(a)))
  return groups
}

const safeName = (text: string) => text.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()

export function conditionsFileName(leagueName: string, seasonLabel?: string | null): string {
  return `${['Playing Conditions', safeName(leagueName), seasonLabel ? safeName(seasonLabel) : ''].filter(Boolean).join(' - ')}.pdf`
}

// Fetches the uploaded document and hands the browser a download. Returns false when the fetch is blocked (CORS, offline, a bad answer), so the
// caller can open the document in a new tab instead.
export async function downloadRemoteFile(url: string, filename: string): Promise<boolean> {
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    const blob = await response.blob()
    triggerDownload(URL.createObjectURL(blob), filename)
    return true
  } catch {
    return false
  }
}
