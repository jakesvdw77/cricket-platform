import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query'
import api from './axiosConfig'
import { myPlayersKey } from './myPlayersApi'
import { HELD_PLAYER_SOURCE, usePlayerSource } from './playerSource'
import type { PlayerSourceValue } from './playerSource'

// docs/specs/145 (Player Hub Results): the held player's results that a manager has shown in the Player Hub.
// Backend: GET /api/v1/me/players/{playerKey}/results[/summary|/filters|/{matchId}], authorised by the caller's own active link.

export type MyResultCompetition = 'LEAGUE' | 'FRIENDLY'
export type MyResultOutcome = 'WON' | 'LOST' | 'TIED' | 'DRAWN' | 'NO_RESULT' | 'ABANDONED' | 'INTERNAL'
export type MyResultDismissal =
  | 'NOT_OUT'
  | 'BOWLED'
  | 'CAUGHT'
  | 'CAUGHT_AND_BOWLED'
  | 'LBW'
  | 'STUMPED'
  | 'RUN_OUT'
  | 'HIT_WICKET'
  | 'HANDLED_BALL'
  | 'OBSTRUCTING_FIELD'
  | 'HIT_BALL_TWICE'
  | 'TIMED_OUT'
  | 'RETIRED_NOT_OUT'
  | 'RETIRED_OUT'

export interface MyResultScope {
  seasonId?: string | null
  teamId?: string | null
  leagueId?: string | null
  // A "Friendly" chip sends FRIENDLY and no leagueId.
  competition?: MyResultCompetition | null
}

export interface MyResultOurTeam {
  side: 'HOME' | 'AWAY'
  teamId?: string | null
  teamName: string
}

export interface MyResultBattingInnings {
  runs: number
  balls: number
  notOut: boolean
  howOut?: MyResultDismissal | null
  fours: number
  sixes: number
}

export interface MyResultBowlingSpell {
  balls: number
  maidens: number
  runs: number
  wickets: number
  dots?: number | null
  wides?: number | null
  noBalls?: number | null
}

export interface MyResultRow {
  matchId: string
  matchDate: string
  ourTeams: MyResultOurTeam[]
  opponentName?: string | null
  derby: boolean
  leagueId?: string | null
  leagueName?: string | null
  competition: MyResultCompetition
  result: MyResultOutcome
  homeName: string
  awayName: string
  homeScore: string
  awayScore: string
  resultLine?: string | null
  ballsPerOver: number
  hasBattingCard: boolean
  hasBowlingCard: boolean
  batting: {
    status: 'NO_CARD' | 'DID_NOT_BAT' | 'BATTED'
    innings?: MyResultBattingInnings[] | null
    inningsCount: number
    runs: number
    ballsFaced: number
    fours: number
    sixes: number
  }
  bowling: {
    status: 'NO_CARD' | 'DID_NOT_BOWL' | 'BOWLED'
    spells?: MyResultBowlingSpell[] | null
    balls: number
    maidens: number
    runs: number
    wickets: number
    dots: number
  }
  fielding: { status: 'NO_CARD' | 'RECORDED'; catches: number; stumpings: number; runOuts: number }
  awards: { playerOfTheMatch: number; teamPlayerOfTheMatch: number }
}

export interface MyResultList {
  scope: MyResultScope
  page: { number: number; size: number; totalElements: number; hasMore: boolean }
  rows: MyResultRow[]
}

export interface MyResultSummary {
  scope: MyResultScope
  matches: number
  won: number
  lost: number
  tied: number
  drawn: number
  internal: number
  runs: number
  wickets: number
  catches: number
  playerOfTheMatch: number
  highestScore?: { runs: number; notOut: boolean } | null
  bestBowling?: { wickets: number; runs: number } | null
  lastFive: MyResultRow[]
}

export interface MyResultFilters {
  currentSeasonId?: string | null
  seasons: { id: string; name: string }[]
  teams: { id: string; name: string }[]
  leagues: { id: string; name: string }[]
  // The distinct season, league and team combinations of the shown results (leagueId null is a friendly), so the League then Team
  // cascade needs no extra request.
  combos: { seasonId: string; leagueId: string | null; teamId: string }[]
}

export interface MyResultBatter {
  name: string
  mine: boolean
  position: number
  howOut?: MyResultDismissal | null
  bowler?: string | null
  fielder?: string | null
  runs: number
  balls: number
  fours: number
  sixes: number
}

export interface MyResultBowler {
  name: string
  mine: boolean
  overs: string
  maidens: number
  runs: number
  wickets: number
  wides: number
  noBalls: number
  dots: number
}

export interface MyResultInnings {
  sequence: number
  battingSide: 'HOME' | 'AWAY'
  battingTeamName: string
  runs: number
  wickets: number
  overs: string
  extras: number
  wides: number
  noBalls: number
  byes: number
  legByes: number
  penaltyRuns: number
  batting: MyResultBatter[]
  didNotBat: string[]
  bowling: MyResultBowler[]
}

export interface MyResultDetail {
  mine: MyResultRow
  venue?: string | null
  innings: MyResultInnings[]
  awards: { type: 'PLAYER_OF_MATCH' | 'TEAM_PLAYER_OF_MATCH'; side?: 'HOME' | 'AWAY' | null; playerName: string }[]
}

export const RESULTS_PAGE_SIZE = 20

const params = (scope: MyResultScope) => ({
  ...(scope.seasonId ? { seasonId: scope.seasonId } : {}),
  ...(scope.teamId ? { teamId: scope.teamId } : {}),
  ...(scope.leagueId ? { leagueId: scope.leagueId } : {}),
  ...(scope.competition ? { competition: scope.competition } : {}),
})

export const myResultsKey = (key: string | undefined, root: readonly string[] = myPlayersKey) => [...root, key, 'results'] as const

export async function getMyPlayerResults(key: string, scope: MyResultScope, page: number, source: PlayerSourceValue = HELD_PLAYER_SOURCE): Promise<MyResultList> {
  const { data } = await api.get<MyResultList>(`${source.base(key)}/results`, { params: { ...params(scope), ...source.params, page, size: RESULTS_PAGE_SIZE } })
  return data
}

export async function getMyPlayerResultsSummary(key: string, scope: MyResultScope, source: PlayerSourceValue = HELD_PLAYER_SOURCE): Promise<MyResultSummary> {
  const { data } = await api.get<MyResultSummary>(`${source.base(key)}/results/summary`, { params: { ...params(scope), ...source.params } })
  return data
}

export async function getMyPlayerResultsFilters(key: string, source: PlayerSourceValue = HELD_PLAYER_SOURCE): Promise<MyResultFilters> {
  const url = `${source.base(key)}/results/filters`
  const { data } = Object.keys(source.params).length > 0 ? await api.get<MyResultFilters>(url, { params: source.params }) : await api.get<MyResultFilters>(url)
  return data
}

export async function getMyPlayerResult(key: string, matchId: string, source: PlayerSourceValue = HELD_PLAYER_SOURCE): Promise<MyResultDetail> {
  const url = `${source.base(key)}/results/${matchId}`
  const { data } = Object.keys(source.params).length > 0 ? await api.get<MyResultDetail>(url, { params: source.params }) : await api.get<MyResultDetail>(url)
  return data
}

// The list, page by page: more rows are asked of the server (never sliced in the browser) and flattened by the caller.
// docs/specs/146: the scoreboard ticker also passes a longer `staleTime`.
export function useMyPlayerResults(key: string | undefined, scope: MyResultScope, enabled = true, staleTime?: number) {
  const source = usePlayerSource()
  return useInfiniteQuery({
    queryKey: [...myResultsKey(key, source.keyRoot), 'list', params(scope)],
    queryFn: ({ pageParam }) => getMyPlayerResults(key as string, scope, pageParam, source),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.page.hasMore ? last.page.number + 1 : undefined),
    placeholderData: keepPreviousData,
    ...(staleTime !== undefined && { staleTime }),
    retry: false,
    enabled: Boolean(key) && enabled,
  })
}

export function useMyPlayerResultsSummary(key: string | undefined, scope: MyResultScope, enabled = true) {
  const source = usePlayerSource()
  return useQuery({
    queryKey: [...myResultsKey(key, source.keyRoot), 'summary', params(scope)],
    queryFn: () => getMyPlayerResultsSummary(key as string, scope, source),
    placeholderData: keepPreviousData,
    retry: false,
    enabled: Boolean(key) && enabled,
  })
}

// One summary per scope (the record under each filter chip). The same keys as useMyPlayerResultsSummary, so a scope that is also the
// page's own scope is fetched once.
export function useMyPlayerResultsSummaries(key: string | undefined, scopes: MyResultScope[], enabled = true) {
  // Two chips can ask for the same scope (for example "All Leagues" and "All Teams" both mean no filter): ask once per distinct scope, or React
  // Query logs "Duplicate Queries found". The result keeps one entry per requested scope, in order.
  const source = usePlayerSource()
  const unique: MyResultScope[] = []
  const at: number[] = scopes.map((scope) => {
    const id = JSON.stringify(params(scope))
    const found = unique.findIndex((other) => JSON.stringify(params(other)) === id)
    if (found >= 0) return found
    unique.push(scope)
    return unique.length - 1
  })
  const results = useQueries({
    queries: unique.map((scope) => ({
      queryKey: [...myResultsKey(key, source.keyRoot), 'summary', params(scope)],
      queryFn: () => getMyPlayerResultsSummary(key as string, scope, source),
      retry: false,
      enabled: Boolean(key) && enabled,
    })),
  })
  return at.map((index) => results[index])
}

export function useMyPlayerResultsFilters(key: string | undefined) {
  const source = usePlayerSource()
  return useQuery({
    queryKey: [...myResultsKey(key, source.keyRoot), 'filters'],
    queryFn: () => getMyPlayerResultsFilters(key as string, source),
    retry: false,
    enabled: Boolean(key),
  })
}

export function useMyPlayerResult(key: string | undefined, matchId: string | undefined) {
  const source = usePlayerSource()
  return useQuery({
    queryKey: [...myResultsKey(key, source.keyRoot), 'detail', matchId],
    queryFn: () => getMyPlayerResult(key as string, matchId as string, source),
    retry: false,
    enabled: Boolean(key) && Boolean(matchId),
  })
}
