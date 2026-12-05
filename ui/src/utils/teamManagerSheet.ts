import type { TeamManagerMatchDto, TeamManagerPlayerDto, TeamManagerSquadDto } from '../api/teamManagerApi'
import type { TeamSheetSpec } from './share/printableTeamSheetPdf'
import { EMPTY_MATCH_INFO, sheetDate, sheetTime, teamSheetFileName } from './teamSheet'
import type { SheetMatchInfo, SheetPlayer } from './teamSheet'

// docs/specs/164-team-manager.md (Rules 5 to 7, Print Team Sheet): the sheet spec for a team manager, built from the Team Manager DTOs
// already loaded (no extra request). Pure; no React. The poster extras (affiliation, host, sponsors) are not in the DTOs, so they are
// left undefined (plan Flag 9). Names are full names, as on every printed sheet (spec 153).

export type TeamManagerSheetMode = 'side' | 'squad' | 'blank'

const compare = (a: string, b: string): number => a.localeCompare(b, undefined, { sensitivity: 'base' })

const toSheetPlayer = (player: TeamManagerPlayerDto, index: number): SheetPlayer => ({
  key: `${index}-${player.firstName}-${player.lastName}`,
  firstName: player.firstName,
  lastName: player.lastName,
  shirt: player.shirtNumber ?? null,
  isCaptain: player.captain,
  isKeeper: player.keeper,
  ...(player.twelfth ? { twelfth: true } : {}),
  battingPosition: player.twelfth ? null : (player.battingPosition ?? null),
})

// "yyyy-MM-dd" and "HH:mm" (or "HH:mm:ss") as one ISO local date-time the shared sheet helpers read.
const localIso = (date: string, time?: string | null): string => `${date}T${(time ?? '00:00').slice(0, 5)}:00`

// The match as the sheet prints it. The league has no logo in the DTO; the opposition's crest comes from `opposition.logoUrl`.
function matchInfo(match: TeamManagerMatchDto): SheetMatchInfo {
  const iso = localIso(match.date, match.time)
  const overs = match.playingConditions?.conditions?.maxOversPerInnings
  return {
    league: match.league?.name ?? match.playingConditions?.leagueName ?? null,
    opposition: match.opposition.name?.trim() || null,
    date: sheetDate(iso),
    time: match.time ? sheetTime(iso) : null,
    venue: match.venue?.trim() || match.playingAreaName?.trim() || null,
    overs: overs ? `${overs} overs` : null,
    oppositionLogoUrl: match.opposition.logoUrl ?? null,
  }
}

// The Selected Side poster: the saved line-up exactly as the server sent it (batting order, the twelfth man last), no empty lines.
export function selectedSideSheet(match: TeamManagerMatchDto): TeamSheetSpec {
  return {
    teamName: match.ourTeam.name,
    subtitle: match.season?.name ?? null,
    teamLogoUrl: match.ourTeam.logoUrl ?? null,
    leagueLogoUrl: null,
    match: matchInfo(match),
    players: match.lineup.map(toSheetPlayer),
    selectedSide: true,
  }
}

// The Whole Squad and Blank sheets: the squad listed alphabetically by surname then first name (spec 153). Whole Squad carries the
// league when the team plays in exactly one; Blank leaves every match box empty to write on. Neither pre-marks anyone.
export function squadSheet(squad: TeamManagerSquadDto, mode: 'squad' | 'blank'): TeamSheetSpec {
  const leagues = [...new Set(squad.playingConditions.map((entry) => entry.leagueName).filter((name): name is string => Boolean(name)))]
  const players = squad.players
    .map(toSheetPlayer)
    .sort((a, b) => compare(a.lastName, b.lastName) || compare(a.firstName, b.firstName))
  return {
    teamName: squad.team.name,
    subtitle: squad.season?.name ?? null,
    teamLogoUrl: squad.team.logoUrl ?? null,
    leagueLogoUrl: null,
    match: { ...EMPTY_MATCH_INFO, league: mode === 'squad' && leagues.length === 1 ? leagues[0] : null },
    players,
  }
}

// The sheet for the chosen mode; null when there is nothing to print (no saved side, or the data the mode needs is not loaded).
export function teamManagerSheetSpec(mode: TeamManagerSheetMode, match?: TeamManagerMatchDto, squad?: TeamManagerSquadDto): TeamSheetSpec | null {
  if (mode === 'side') return match && match.lineup.length > 0 ? selectedSideSheet(match) : null
  return squad ? squadSheet(squad, mode) : null
}

// "Team Sheet - Team - Opposition - 2026-11-19.pdf" for a side, "Team Sheet - Team (blank).pdf" for the squad sheets.
export function teamManagerSheetFileName(mode: TeamManagerSheetMode, spec: TeamSheetSpec, match?: TeamManagerMatchDto): string {
  if (mode === 'side') return teamSheetFileName({ teamName: spec.teamName, kind: 'match', opposition: spec.match.opposition, isoDate: match ? localIso(match.date, match.time) : null })
  return teamSheetFileName({ teamName: spec.teamName, kind: 'blank' })
}
